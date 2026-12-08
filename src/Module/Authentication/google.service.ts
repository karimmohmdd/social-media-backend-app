import { randomBytes } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import type { TokenPayload } from "google-auth-library";
import {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
} from "../../config/config.ts";
import { getAndDeleteValue, setValue } from "../../common/cache.service.ts";
import {
  ApplicationException,
  BadRequestException,
  ConflictException,
  UnAuthorizedException,
} from "../../common/types/exceptions.ts";
import { createLoginTokens } from "../../common/security/token.security.ts";
import { isDuplicateKey } from "../../DB/Repository/base.repository.ts";
import { userRepository } from "../../DB/Repository/user.repository.ts";

export const googleStateTTL = 10 * 60;

const googleStateKey = (state: string) => "GoogleOAuth::" + state;

function googleClient() {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    throw new ApplicationException("Google sign-in is not configured", 503, {
      GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID ? "configured" : "missing",
      GOOGLE_CLIENT_SECRET: GOOGLE_CLIENT_SECRET ? "configured" : "missing",
      GOOGLE_REDIRECT_URI: GOOGLE_REDIRECT_URI ? "configured" : "missing",
    });
  }
  const redirect = URL.parse(GOOGLE_REDIRECT_URI);
  const localHTTP =
    redirect?.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(redirect.hostname);
  if (redirect?.protocol !== "https:" && !localHTTP) {
    throw new ApplicationException(
      "Google redirect URI must use HTTPS outside localhost",
      503,
    );
  }
  return new OAuth2Client(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
  );
}

export async function beginGoogleSignIn() {
  const client = googleClient();
  const { codeVerifier, codeChallenge } =
    await client.generateCodeVerifierAsync();
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");

  await setValue({
    key: googleStateKey(state),
    value: { codeVerifier, nonce },
    options: { expiration: { value: googleStateTTL } },
  });

  const url = new URL(
    client.generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
    }),
  );
  url.searchParams.set("nonce", nonce);

  return { state, url: url.toString() };
}

export async function completeGoogleSignIn({
  code,
  state,
  browserState,
}: {
  code?: string;
  state: string;
  browserState?: string;
}) {
  const client = googleClient();

  if (state !== browserState)
    throw new BadRequestException("Invalid Google sign-in state");
  const challenge = await getAndDeleteValue(googleStateKey(state));
  if (
    !challenge ||
    typeof challenge !== "object" ||
    !("codeVerifier" in challenge) ||
    typeof challenge.codeVerifier !== "string" ||
    !("nonce" in challenge) ||
    typeof challenge.nonce !== "string"
  ) {
    throw new BadRequestException("Google sign-in state is expired");
  }
  if (!code) throw new BadRequestException("Google sign-in was cancelled");

  let identity: TokenPayload | undefined;
  try {
    const { tokens } = await client.getToken({
      code,
      codeVerifier: challenge.codeVerifier,
    });
    if (!tokens.id_token) throw new Error("Missing Google ID token");

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID,
    });
    identity = ticket.getPayload();
  } catch {
    throw new UnAuthorizedException("Google sign-in could not be verified");
  }

  if (
    !identity?.sub ||
    !identity.email ||
    identity.email_verified !== true ||
    !("nonce" in identity) ||
    identity.nonce !== challenge.nonce
  ) {
    throw new UnAuthorizedException("Google sign-in could not be verified");
  }

  const existingUser = await userRepository.findByGoogleId(identity.sub);
  if (existingUser) return createLoginTokens({ user: existingUser });

  try {
    const user = await userRepository.createOneDoc({
      insertedData: {
        googleId: identity.sub,
        email: identity.email.toLowerCase(),
        firstname: identity.given_name?.trim().slice(0, 20) || "Google",
        lastname: identity.family_name?.trim().slice(0, 20) || "User",
        confirmEmail: true,
      },
    });
    return createLoginTokens({ user });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const user = await userRepository.findByGoogleId(identity.sub);
    if (!user)
      throw new ConflictException("An account already exists with this email");
    return createLoginTokens({ user });
  }
}
