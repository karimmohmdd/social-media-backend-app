import * as z from "zod";
import { ReactionEnum } from "../../common/enums/post.enum.ts";
import { paginationFields, validationFields } from "../../common/validation.ts";

const postBody = z.strictObject({
  content: z.string().trim().min(1).max(5000),
});

export const postParams = z.object({ postId: validationFields.id });

export const createPostSchema = () => z.object({ body: postBody });
export const listPostsSchema = () =>
  z.object({ query: z.object(paginationFields) });
export const postIdSchema = () => z.object({ params: postParams });
export const updatePostSchema = () => postIdSchema().extend({ body: postBody });
export const reactSchema = () =>
  postIdSchema().extend({
    body: z.strictObject({ reaction: z.enum(ReactionEnum) }),
  });
