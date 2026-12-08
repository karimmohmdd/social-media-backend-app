import type { infer as Infer } from "zod";
import type {
  createPostSchema,
  listPostsSchema,
  postIdSchema,
  reactSchema,
  updatePostSchema,
} from "./post.validation.ts";

export type CreatePostDto = Infer<ReturnType<typeof createPostSchema>>["body"];
export type ListPostsDto = Infer<ReturnType<typeof listPostsSchema>>["query"];
export type PostIdParams = Infer<ReturnType<typeof postIdSchema>>["params"];
export type UpdatePostDto = Infer<ReturnType<typeof updatePostSchema>>["body"];
export type ReactDto = Infer<ReturnType<typeof reactSchema>>["body"];
