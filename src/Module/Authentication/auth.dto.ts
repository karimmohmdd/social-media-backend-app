import type { infer as Infer } from "zod";
import type {
  confirmEmailSchema,
  googleCallbackSchema,
  loginSchema,
  resendConfirmEmailSchema,
  resetPasswordSchema,
  signupSchema,
} from "./auth.validation.ts";

export type SignupDto = Infer<ReturnType<typeof signupSchema>>["body"];
export type LoginDto = Infer<ReturnType<typeof loginSchema>>["body"];
export type ConfirmEmailDto = Infer<
  ReturnType<typeof confirmEmailSchema>
>["body"];
export type EmailDto = Infer<
  ReturnType<typeof resendConfirmEmailSchema>
>["body"];
export type ResetPasswordDto = Infer<
  ReturnType<typeof resetPasswordSchema>
>["body"];
export type GoogleCallbackDto = Infer<
  ReturnType<typeof googleCallbackSchema>
>["query"];
