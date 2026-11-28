import type { Request, RequestHandler } from "express";
import {
  processFields,
  processFile,
  processFiles,
  deleteUploadedFiles,
} from "../common/utils/multer/multer.service.ts";

export async function checkFileContent({
  req,
  acceptedFileTypes = [],
  folderName,
}: {
  req: Request;
  acceptedFileTypes?: string[];
  folderName?: string;
}) {
  if (req.file) {
    await processFile({ file: req.file, acceptedFileTypes, folderName });
  } else if (Array.isArray(req.files)) {
    await processFiles({ files: req.files, acceptedFileTypes, folderName });
  } else if (typeof req.files === "object") {
    await processFields({ fields: req.files, acceptedFileTypes, folderName });
  }
}

export function handelFileMiddleware({
  multerMiddleware,
  folderName,
  acceptedFileTypes,
}: {
  multerMiddleware: RequestHandler;
  folderName?: string;
  acceptedFileTypes?: string[];
}): RequestHandler {
  return async (req, res, next) => {
    const customNext = async (error?: unknown) => {
      if (error) {
        // multer error (e.g. file too large) — clean up any files already saved
        await deleteUploadedFiles(req);
        next(error);
        return;
      }

      try {
        await checkFileContent({
          req,
          folderName,
          acceptedFileTypes,
        });
        next();
      } catch (error) {
        // validation error — clean up all uploaded files
        await deleteUploadedFiles(req);
        next(error);
      }
    };

    return multerMiddleware(req, res, customNext);
  };
}
