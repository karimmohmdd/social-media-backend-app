import { Router } from "express";
import { getAuthData } from "../../Middleware/authentication.middleware.ts";
import { successResponse } from "../../Middleware/response.middleware.ts";
import validation, {
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
} from "../../Middleware/validation.middleware.ts";
import type { PostIdParams } from "../post/post.dto.ts";
import type {
  CommentIdParams,
  CreateCommentDto,
  ListCommentsDto,
  UpdateCommentDto,
} from "./comment.dto.ts";
import { CommentService } from "./comment.service.ts";
import {
  commentIdSchema,
  createCommentSchema,
  listCommentsSchema,
  updateCommentSchema,
} from "./comment.validation.ts";

const commentRouter = Router({ mergeParams: true });
const commentService = new CommentService();

commentRouter.post("/", validation(createCommentSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  const result = await commentService.createComment(
    postId,
    getValidatedBody<CreateCommentDto>(req),
    getAuthData(req).user,
  );
  successResponse({ res, data: result, msg: "created", statusCode: 201 });
});

commentRouter.get("/", validation(listCommentsSchema), async (req, res) => {
  const { postId } = getValidatedParams<PostIdParams>(req);
  const result = await commentService.getPostComments(
    postId,
    getValidatedQuery<ListCommentsDto>(req),
    getAuthData(req).user,
  );
  successResponse({ res, data: result });
});

commentRouter.get(
  "/:commentId",
  validation(commentIdSchema),
  async (req, res) => {
    const result = await commentService.getComment(
      getValidatedParams<CommentIdParams>(req),
      getAuthData(req).user,
    );
    successResponse({ res, data: result });
  },
);

commentRouter.patch(
  "/:commentId",
  validation(updateCommentSchema),
  async (req, res) => {
    const result = await commentService.updateComment(
      getValidatedParams<CommentIdParams>(req),
      getValidatedBody<UpdateCommentDto>(req),
      getAuthData(req).user,
    );
    successResponse({ res, data: result });
  },
);

commentRouter.delete(
  "/:commentId",
  validation(commentIdSchema),
  async (req, res) => {
    await commentService.deleteComment(
      getValidatedParams<CommentIdParams>(req),
      getAuthData(req).user,
    );
    successResponse({ res });
  },
);

export default commentRouter;
