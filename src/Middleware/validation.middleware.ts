import { BadRequestException } from "../common/types/exceptions.ts";
import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { SystemLanguageEnum } from "../common/enums/system.enum.ts";

function validation(schema: (lang: string) => ZodType) {
  return function (req: Request, res: Response, next: NextFunction) {
    const lang = req.headers["accept-language"] || SystemLanguageEnum.EN;

    const validateData = schema(lang).safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
      files: req.files,
      file: req.file,
    });

    if (!validateData.success) {
      throw new BadRequestException("Validation Failed", {
        issues: validateData.error.issues,
      });
    }

    req.validateData = validateData.data;

    next();
  };
}

export function getValidatedBody<Body>(req: Request): Body {
  return (req.validateData as { body: Body }).body;
}

export function getValidatedQuery<Query>(req: Request): Query {
  return (req.validateData as { query: Query }).query;
}

export function getValidatedParams<Params>(req: Request): Params {
  return (req.validateData as { params: Params }).params;
}

export default validation;
