import { Router } from "express";
import type { CookieOptions } from "express";
import {
  signup,
  login,
  resendConfirmEmail,
  confirmEmail,
  sendOtpForgetPassword,
  verifyForgotPassword,
  resetPassword,
} from "./auth.service.ts";
import { successResponse } from "../../Middleware/response.middleware.ts";
import validation, {
  getValidatedBody,
  getValidatedQuery,
} from "../../Middleware/validation.middleware.ts";
import type {
  ConfirmEmailDto,
  EmailDto,
  GoogleCallbackDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
} from "./auth.dto.ts";
import {
  confirmEmailSchema,
  forgetPasswordSchema,
  googleCallbackSchema,
  loginSchema,
  resendConfirmEmailSchema,
  resetPasswordSchema,
  signupSchema,
  verifyForgotPasswordSchema,
} from "./auth.validation.ts";
import getLimiter from "../../common/rate-limit.ts";
import { GOOGLE_REDIRECT_URI } from "../../config/config.ts";
import {
  beginGoogleSignIn,
  completeGoogleSignIn,
  googleStateTTL,
} from "./google.service.ts";
import auth, {
  getAuthData,
} from "../../Middleware/authentication.middleware.ts";
import { TokenTypeEnum } from "../../common/enums/token.enum.ts";
import type { LogoutActionEnum } from "../../common/enums/system.enum.ts";
import { UserService } from "../User/user.service.ts";
import { logoutSchema } from "../User/user.validation.ts";

const authController = Router();
const userService = new UserService();
export const sessionController = Router();

sessionController.post(
  "/rotate-token",
  auth(TokenTypeEnum.REFRESH),
  async (req, res) => {
    const result = await userService.rotateToken(getAuthData(req).payload);
    res.set("Cache-Control", "no-store");
    successResponse({ res, data: result });
  },
);

sessionController.post(
  "/logout",
  auth(),
  validation(logoutSchema),
  async (req, res) => {
    const { payload, user } = getAuthData(req);
    const { action } = getValidatedBody<{ action: LogoutActionEnum }>(req);
    await userService.logout(payload, user, action);
    successResponse({ res });
  },
);

authController.use(sessionController);

authController.post("/signup", validation(signupSchema), async (req, res) => {
  const result = await signup(getValidatedBody<SignupDto>(req));

  successResponse({ res, data: result, msg: "created", statusCode: 201 });
});

const limiter = getLimiter({ ttl: 15 * 60, limit: 5 });

authController.post(
  "/login",
  limiter,
  validation(loginSchema),
  async (req, res) => {
    const result = await login(getValidatedBody<LoginDto>(req));
    res.set("Cache-Control", "no-store");
    successResponse({ res, data: result, msg: "done", statusCode: 200 });
  },
);

const googleCookieSecure = GOOGLE_REDIRECT_URI?.startsWith("https://") === true;
const googleCookieName = googleCookieSecure
  ? "__Host-googleOAuthState"
  : "googleOAuthState";
const googleCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: googleCookieSecure,
  path: "/",
};

authController.get("/google", limiter, async (req, res) => {
  const { state, url } = await beginGoogleSignIn();
  res.set("Cache-Control", "no-store");
  res.cookie(googleCookieName, state, {
    ...googleCookieOptions,
    maxAge: googleStateTTL * 1000,
  });
  res.redirect(url);
});

authController.get(
  "/google/callback",
  limiter,
  validation(googleCallbackSchema),
  async (req, res) => {
    const { code, state } = getValidatedQuery<GoogleCallbackDto>(req);
    const cookiePrefix = googleCookieName + "=";
    const browserState = req.headers.cookie
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(cookiePrefix))
      ?.slice(cookiePrefix.length);

    res.set("Cache-Control", "no-store");
    if (browserState === state)
      res.clearCookie(googleCookieName, googleCookieOptions);
    const result = await completeGoogleSignIn({ code, state, browserState });
    successResponse({ res, data: result });
  },
);

authController.patch(
  "/confirm-email",
  validation(confirmEmailSchema),
  async (req, res) => {
    const result = await confirmEmail(getValidatedBody<ConfirmEmailDto>(req));
    successResponse({ res, data: result, msg: "done", statusCode: 200 });
  },
);

authController.post(
  "/resend-otp",
  validation(resendConfirmEmailSchema),
  async (req, res) => {
    const result = await resendConfirmEmail(
      getValidatedBody<EmailDto>(req).email,
    );
    successResponse({ res, data: result, msg: "done", statusCode: 200 });
  },
);

authController.post(
  "/send-otp-forget-password",
  validation(forgetPasswordSchema),
  async (req, res) => {
    const result = await sendOtpForgetPassword(getValidatedBody<EmailDto>(req));
    successResponse({ res, data: result, msg: "done", statusCode: 200 });
  },
);

authController.patch(
  "/verify-forget-password",
  validation(verifyForgotPasswordSchema),
  async (req, res) => {
    await verifyForgotPassword(getValidatedBody<ConfirmEmailDto>(req));
    successResponse({ res, msg: "done", statusCode: 200 });
  },
);

authController.patch(
  "/reset-password",
  validation(resetPasswordSchema),
  async (req, res) => {
    const result = await resetPassword(getValidatedBody<ResetPasswordDto>(req));
    successResponse({ res, data: result, msg: "done", statusCode: 200 });
  },
);

export default authController;
