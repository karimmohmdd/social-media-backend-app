import type { UserDocument } from "../../DB/Model/user.model.ts";
import { CommentRepository } from "../../DB/Repository/comment.repository.ts";
import { PostRepository } from "../../DB/Repository/post.repository.ts";
import {
  ForbiddenException,
  NotFoundException,
} from "../../common/types/exceptions.ts";
import type {
  CommentIdParams,
  CreateCommentDto,
  ListCommentsDto,
  UpdateCommentDto,
} from "./comment.dto.ts";

export class CommentService {
  private readonly _commentRepo = new CommentRepository();
  private readonly _postRepo = new PostRepository();

  async createComment(
    postId: string,
    { content }: CreateCommentDto,
    user: UserDocument,
  ) {
    return this._postRepo.transaction(async (session) => {
      const post = await this._postRepo.lockForComment(postId, session);
      if (!post) throw new NotFoundException("Post not found");

      return this._commentRepo.createOneDoc({
        insertedData: { content, postId: post._id, createdBy: user._id },
        options: { session },
      });
    });
  }

  async getPostComments(postId: string, query: ListCommentsDto) {
    await this.findPost(postId);
    return this._commentRepo.findByPost(postId, query);
  }

  async getComment({ postId, commentId }: CommentIdParams) {
    const comment = await this._commentRepo.findInPost(postId, commentId);
    if (!comment) throw new NotFoundException("Comment not found");
    return comment;
  }

  async updateComment(
    params: CommentIdParams,
    { content }: UpdateCommentDto,
    user: UserDocument,
  ) {
    const { postId, commentId } = params;
    const comment = await this.getComment(params);
    if (!comment.createdBy.equals(user._id)) {
      throw new ForbiddenException(
        "Only the comment owner can update this comment",
      );
    }

    const updatedComment = await this._commentRepo.findOneAndUpdateDoc({
      filter: { _id: commentId, postId, createdBy: user._id },
      update: { $set: { content } },
    });
    if (!updatedComment) throw new NotFoundException("Comment not found");
    return updatedComment;
  }

  async deleteComment(
    { postId, commentId }: CommentIdParams,
    user: UserDocument,
  ) {
    const post = await this.findPost(postId);
    const comment = await this.getComment({ postId, commentId });
    if (
      !comment.createdBy.equals(user._id) &&
      !post.createdBy.equals(user._id)
    ) {
      throw new ForbiddenException(
        "Only the comment owner or post owner can delete this comment",
      );
    }

    const { matchedCount } = await this._commentRepo.updateDoc({
      filter: { _id: commentId, postId },
      update: { $set: { deletedAt: new Date() } },
    });
    if (!matchedCount) throw new NotFoundException("Comment not found");
  }

  private async findPost(postId: string) {
    const post = await this._postRepo.findByIdDoc({ id: postId });
    if (!post) throw new NotFoundException("Post not found");
    return post;
  }
}
