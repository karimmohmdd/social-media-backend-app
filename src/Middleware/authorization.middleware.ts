import { ForbiddenException } from "../common/types/exceptions.ts";
import type { NextFunction, Request, Response } from "express";
import type { RoleEnum } from "../common/enums/user.enum.ts";

function authorization(roles: RoleEnum[] = []) {
  return async function (req: Request, res: Response, next: NextFunction) {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ForbiddenException("You don't have access");
    }

    next();
  };
}

export default authorization;
