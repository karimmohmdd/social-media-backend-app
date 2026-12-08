import * as z from "zod";
import { PrivacyEnum, ReactionEnum } from "../../common/enums/post.enum.ts";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";
import { uploadRules } from "../../common/services/s3.service.ts";
import { paginationFields, validationFields } from "../../common/validation.ts";
import { uploadIdsSchema } from "../Upload/upload.validation.ts";

const postBody = z.strictObject({
  content: z.string().trim().min(1).max(5000),
  privacy: z.enum(PrivacyEnum).optional(),
  attachmentUploadIds: uploadIdsSchema(
    uploadRules[UploadPurpose.Post].count,
  ).optional(),
});

export const postParams = z.object({ postId: validationFields.id });

export const createPostSchema = () => z.object({ body: postBody });
export const listPostsSchema = () =>
  z.object({ query: z.object(paginationFields) });
export const postIdSchema = () => z.object({ params: postParams });
export const updatePostSchema = () =>
  postIdSchema().extend({
    body: postBody.partial().refine((body) => Object.keys(body).length > 0),
  });
export const reactSchema = () =>
  postIdSchema().extend({
    body: z.strictObject({ reaction: z.enum(ReactionEnum) }),
  });
