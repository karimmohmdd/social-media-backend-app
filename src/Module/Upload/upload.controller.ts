import { Router } from "express";
import auth, {
  getAuthData,
} from "../../Middleware/authentication.middleware.ts";
import { successResponse } from "../../Middleware/response.middleware.ts";
import validation, {
  getValidatedBody,
} from "../../Middleware/validation.middleware.ts";
import { s3Service } from "../../common/services/s3.service.ts";
import { uploadFormSchema } from "./upload.validation.ts";
import type { UploadFormDto } from "./upload.validation.ts";

const uploadRouter = Router();

uploadRouter.post(
  "/",
  auth(),
  validation(uploadFormSchema),
  async (req, res) => {
    const { user } = getAuthData(req);
    const { purpose, files } = getValidatedBody<UploadFormDto>(req);
    const result = await s3Service.createUploadForms(purpose, user.id, files);
    res.set("Cache-Control", "no-store");
    successResponse({ res, data: result });
  },
);

export default uploadRouter;
