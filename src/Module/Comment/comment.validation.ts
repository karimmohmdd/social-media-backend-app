import * as z from "zod";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";
import { uploadRules } from "../../common/services/s3.service.ts";
import { paginationFields, validationFields } from "../../common/validation.ts";
import { uploadIdsSchema } from "../Upload/upload.validation.ts";
import { postParams } from "../post/post.validation.ts";

const commentBody = z.strictObject({
  content: z.string().trim().min(1).max(1000),
  attachmentUploadIds: uploadIdsSchema(
    uploadRules[UploadPurpose.Comment].count,
  ).optional(),
});

export const createCommentSchema = () =>
  z.object({ params: postParams, body: commentBody });

export const listCommentsSchema = () =>
  z.object({ params: postParams, query: z.object(paginationFields) });

export const commentIdSchema = () =>
  z.object({ params: postParams.extend({ commentId: validationFields.id }) });

export const updateCommentSchema = () =>
  commentIdSchema().extend({
    body: commentBody.partial().refine((body) => Object.keys(body).length > 0),
  });
