import jwt from "jsonwebtoken";
import type { JwtPayload, Secret, SignOptions } from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import {
  JWT_ACCESS_EXPIRES_IN,
  JWT_USER_ACCESS_SIGNATURE,
  JWT_REFRESH_EXPIRES_IN,
  JWT_USER_REFRESH_SIGNATURE,
  JWT_ADMIN_ACCESS_SIGNATURE,
  JWT_ADMIN_REFRESH_SIGNATURE,
} from "../../config/config.ts";
import {
  ApplicationException,
  UnAuthorizedException,
} from "../types/exceptions.ts";
import { userRepository } from "../../DB/Repository/user.repository.ts";
import { getRevokeTokenKey, setValue } from "../cache.service.ts";
import { TokenTypeEnum } from "../enums/token.enum.ts";
import { RoleEnum } from "../enums/user.enum.ts";

export type TokenPayload = {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
  aud: [RoleEnum];
  sessionIssuedAt?: number;
};

type SignTokenOptions = {
  payload?: object;
  signature?: Secret;
  options?: SignOptions;
};

export function signToken({
  payload = {},
  signature,
  options,
}: SignTokenOptions) {
  if (!signature) {
    throw new ApplicationException("JWT signature is not configured", 500);
  }
  return jwt.sign(payload, signature, options);
}

export function verifyToken({
  token,
  signature,
}: {
  token: string;
  signature?: Secret;
}) {
  if (!signature) {
    throw new ApplicationException("JWT signature is not configured", 500);
  }

  try {
    return jwt.verify(token, signature);
  } catch {
    throw new UnAuthorizedException("Invalid or expired token");
  }
}

export function decodeToken(token: string) {
  return jwt.decode(token);
}

export function getSignature(
  userRole: RoleEnum | { userRole: RoleEnum } = RoleEnum.User,
) {
  const role = typeof userRole === "object" ? userRole.userRole : userRole;

  switch (role) {
    case RoleEnum.Admin:
      return {
        access_signature: JWT_ADMIN_ACCESS_SIGNATURE,
        refresh_signature: JWT_ADMIN_REFRESH_SIGNATURE,
      };
    case RoleEnum.User:
    default:
      return {
        access_signature: JWT_USER_ACCESS_SIGNATURE,
        refresh_signature: JWT_USER_REFRESH_SIGNATURE,
      };
  }
}

type LoginTokenOptions = {
  user?: { id?: string; _id?: { toString(): string }; role?: RoleEnum };
  payload?: { sub?: string; role?: RoleEnum };
  options?: Omit<SignOptions, "audience">;
  refreshExpiresIn?: number;
};

export function createLoginTokens({
  user,
  payload = {},
  options,
  refreshExpiresIn = JWT_REFRESH_EXPIRES_IN,
}: LoginTokenOptions = {}) {
  const subject = user?.id || user?._id?.toString() || payload.sub;
  const role = user?.role ?? payload.role ?? RoleEnum.User;
  const { access_signature, refresh_signature } = getSignature(role);

  const jwtId = randomUUID();
  const sessionIssuedAt = Date.now();
  const access_token = signToken({
    payload: { aud: [role], sessionIssuedAt, tokenType: TokenTypeEnum.ACCESS },
    signature: access_signature,
    options: {
      ...options,
      expiresIn: JWT_ACCESS_EXPIRES_IN,
      subject,
      jwtid: jwtId,
    },
  });

  const refresh_token = signToken({
    payload: { aud: [role], sessionIssuedAt, tokenType: TokenTypeEnum.REFRESH },
    signature: refresh_signature,
    options: {
      ...options,
      expiresIn: refreshExpiresIn,
      subject,
      jwtid: jwtId,
    },
  });
  return { access_token, refresh_token };
}

function getTokenRole(payload: JwtPayload | string | null) {
  if (!payload || typeof payload === "string" || !Array.isArray(payload.aud)) {
    return;
  }
  const [role]: unknown[] = payload.aud;
  if (role === RoleEnum.User || role === RoleEnum.Admin) {
    return role;
  }
}

export async function checkToken({
  token,
  tokenType,
}: {
  token: string;
  tokenType: TokenTypeEnum;
}) {
  const role = getTokenRole(decodeToken(token));
  if (role === undefined) {
    throw new UnAuthorizedException("Invalid token data");
  }

  const { access_signature, refresh_signature } = getSignature(role);
  const verified = verifyToken({
    token,
    signature:
      tokenType === TokenTypeEnum.ACCESS ? access_signature : refresh_signature,
  });
  if (
    typeof verified === "string" ||
    typeof verified.sub !== "string" ||
    typeof verified.jti !== "string" ||
    typeof verified.iat !== "number" ||
    typeof verified.exp !== "number" ||
    (verified.tokenType !== undefined && verified.tokenType !== tokenType)
  ) {
    throw new UnAuthorizedException("Invalid token data");
  }

  const payload: TokenPayload = {
    sub: verified.sub,
    jti: verified.jti,
    iat: verified.iat,
    exp: verified.exp,
    aud: [role],
    sessionIssuedAt:
      typeof verified.sessionIssuedAt === "number"
        ? verified.sessionIssuedAt
        : undefined,
  };
  const user = await userRepository.findActiveById(payload.sub);
  if (!user) {
    throw new UnAuthorizedException("User Not Found");
  }
  return { user, payload };
}

export async function revokeToken(payload: TokenPayload) {
  const tokenExpiryDate = payload.iat + JWT_REFRESH_EXPIRES_IN;
  const ttl = Math.ceil(tokenExpiryDate - Date.now() / 1000);
  if (ttl <= 0) {
    return false;
  }

  const stored = await setValue({
    key: getRevokeTokenKey({ userId: payload.sub, jti: payload.jti }),
    value: payload.jti,
    options: { expiration: { value: ttl }, condition: "NX" },
  });
  return stored === "OK";
}
