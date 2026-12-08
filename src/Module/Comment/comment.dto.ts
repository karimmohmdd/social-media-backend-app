import type { infer as Infer } from "zod";
import type {
  commentIdSchema,
  createCommentSchema,
  listCommentsSchema,
  updateCommentSchema,
} from "./comment.validation.ts";

export type CreateCommentDto = Infer<
  ReturnType<typeof createCommentSchema>
>["body"];
export type ListCommentsDto = Infer<
  ReturnType<typeof listCommentsSchema>
>["query"];
export type CommentIdParams = Infer<
  ReturnType<typeof commentIdSchema>
>["params"];
export type UpdateCommentDto = Infer<
  ReturnType<typeof updateCommentSchema>
>["body"];
