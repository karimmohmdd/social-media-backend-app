import type { NextFunction, Request, Response } from "express";
import { UnAuthorizedException } from "../common/types/exceptions.ts";
import { TokenTypeEnum } from "../common/enums/token.enum.ts";
import { checkToken } from "../common/security/token.security.ts";
import { getRevokeTokenKey, isExists } from "../common/cache.service.ts";

function auth(tokenType: TokenTypeEnum = TokenTypeEnum.ACCESS) {
  return async function auth(req: Request, res: Response, next: NextFunction) {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new UnAuthorizedException("You need to login");
    }

    const [type, token] = authorization.split(" ");
    if (type !== "Bearer" || !token) {
      throw new UnAuthorizedException("Invalid authorization header");
    }

    const { user, payload } = await checkToken({ token, tokenType });
    const revokeKey = getRevokeTokenKey({
      userId: payload.sub,
      jti: payload.jti,
    });
    const credentialsChangedAt = user.changeCredencialesTime?.getTime();
    if (
      (await isExists(revokeKey)) ||
      (credentialsChangedAt !== undefined &&
        (payload.sessionIssuedAt ?? payload.iat * 1000) <= credentialsChangedAt)
    ) {
      throw new UnAuthorizedException("Logged Out, Login and try again");
    }

    req.user = user;
    req.payload = payload;

    next();
  };
}

export function getAuthData(req: Request) {
  if (!req.user || !req.payload) {
    throw new UnAuthorizedException("You need to login");
  }

  return { user: req.user, payload: req.payload };
}

export default auth;
