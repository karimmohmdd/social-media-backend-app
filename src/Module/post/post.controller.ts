import { Router } from "express";
import auth, {
  getAuthData,
} from "../../Middleware/authentication.middleware.ts";
import { successResponse } from "../../Middleware/response.middleware.ts";
import validation, {
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
} from "../../Middleware/validation.middleware.ts";
import commentRouter from "../Comment/comment.controller.ts";
import type {
  CreatePostDto,
  ListPostsDto,
  PostIdParams,
  ReactDto,
  UpdatePostDto,
} from "./post.dto.ts";
import { PostService } from "./post.service.ts";
import {
  createPostSchema,
  listPostsSchema,
  postIdSchema,
  reactSchema,
  updatePostSchema,
} from "./post.validation.ts";

const postRouter = Router();
const postService = new PostService();

postRouter.use(auth());
postRouter.use("/:postId/comments", commentRouter);

postRouter.post("/", validation(createPostSchema), async (req, res) => {
  const result = await postService.createPost(
    getValidatedBody<CreatePostDto>(req),
    getAuthData(req).user,
  );
  successResponse({ res, data: result, msg: "created", statusCode: 201 });
});

postRouter.get("/", validation(listPostsSchema), async (req, res) => {
  const result = await postService.getMyPosts(
    getValidatedQuery<ListPostsDto>(req),
    getAuthData(req).user,
  );
  successResponse({ res, data: result });
});

postRouter.get("/:postId", validation(postIdSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  const result = await postService.getPost(postId, getAuthData(req).user);
  successResponse({ res, data: result });
});

postRouter.post("/:postId/react", validation(reactSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  const { reaction } = getValidatedBody<ReactDto>(req);
  const result = await postService.react(
    postId,
    reaction,
    getAuthData(req).user,
  );
  successResponse({ res, data: result });
});

postRouter.patch("/:postId", validation(updatePostSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  const result = await postService.updatePost(
    postId,
    getValidatedBody<UpdatePostDto>(req),
    getAuthData(req).user,
  );
  successResponse({ res, data: result });
});

postRouter.delete("/:postId", validation(postIdSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  await postService.deletePost(postId, getAuthData(req).user);
  successResponse({ res });
});

export default postRouter;
