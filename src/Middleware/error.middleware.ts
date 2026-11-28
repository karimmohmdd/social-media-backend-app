import type { NextFunction, Request, Response } from "express";
import { Error as MongooseError } from "mongoose";
import { MulterError } from "multer";
import { ApplicationException } from "../common/types/exceptions.ts";

function globalErrMiddleware(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) return next(error);

  if (error instanceof ApplicationException) {
    res
      .status(error.statusCode)
      .json({ errMsg: error.message, extra: error.cause });
    return;
  }
  if (error instanceof MongooseError.VersionError) {
    res.status(409).json({ errMsg: "The account was updated. Try again" });
    return;
  }
  if (error instanceof MulterError) {
    res.status(400).json({ errMsg: error.message });
    return;
  }
  if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    res.status(400).json({ errMsg: "Invalid JSON body" });
    return;
  }

  res.status(500).json({ errMsg: "Internal Server Error" });
}

export default globalErrMiddleware;
