import type { UserDocument } from "../../DB/Model/user.model.ts";
import { CommentRepository } from "../../DB/Repository/comment.repository.ts";
import { PostRepository } from "../../DB/Repository/post.repository.ts";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";
import { s3Service } from "../../common/services/s3.service.ts";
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
    { content, attachmentUploadIds = [] }: CreateCommentDto,
    user: UserDocument,
  ) {
    const privacyFilter = await this._postRepo.getPrivacyFilter(user);
    const postFilter = {
      _id: postId,
      ...privacyFilter,
    };

    if (attachmentUploadIds.length) {
      const post = await this._postRepo.findOneDoc({ filter: postFilter });
      if (!post) {
        throw new NotFoundException("Post not found");
      }
    }

    const attachmentKeys = await s3Service.confirmUploads(
      UploadPurpose.Comment,
      user.id,
      attachmentUploadIds,
    );
    const comment = await this._postRepo.transaction(async (session) => {
      const post = await this._postRepo.lockForComment(postFilter, session);
      if (!post) {
        throw new NotFoundException("Post not found");
      }

      return this._commentRepo.createOneDoc({
        insertedData: {
          content,
          attachmentKeys,
          postId: post._id,
          createdBy: user._id,
        },
        options: { session },
      });
    });
    return s3Service.withAttachments(comment.toJSON());
  }

  async getPostComments(
    postId: string,
    query: ListCommentsDto,
    user: UserDocument,
  ) {
    await this.findPost(postId, user);
    const { data, count } = await this._commentRepo.findByPost(postId, query);
    const comments = await Promise.all(
      data.map((comment) => s3Service.withAttachments(comment.toJSON())),
    );
    return { data: comments, count };
  }

  async getComment(params: CommentIdParams, user: UserDocument) {
    const { comment } = await this.findComment(params, user);
    return s3Service.withAttachments(comment.toJSON());
  }

  async updateComment(
    { postId, commentId }: CommentIdParams,
    { content, attachmentUploadIds }: UpdateCommentDto,
    user: UserDocument,
  ) {
    const { comment } = await this.findComment({ postId, commentId }, user);
    if (!comment.createdBy.equals(user._id)) {
      throw new ForbiddenException(
        "Only the comment owner can update this comment",
      );
    }

    const changes: { content?: string; attachmentKeys?: string[] } = {};
    if (content !== undefined) {
      changes.content = content;
    }
    if (attachmentUploadIds !== undefined) {
      changes.attachmentKeys = await s3Service.confirmUploads(
        UploadPurpose.Comment,
        user.id,
        attachmentUploadIds,
      );
    }
    const updatedComment = await this._commentRepo.findOneAndUpdateDoc({
      filter: { _id: commentId, postId, createdBy: user._id },
      update: { $set: changes },
    });
    if (!updatedComment) {
      throw new NotFoundException("Comment not found");
    }
    return s3Service.withAttachments(updatedComment.toJSON());
  }

  async deleteComment(
    { postId, commentId }: CommentIdParams,
    user: UserDocument,
  ) {
    const { post, comment } = await this.findComment(
      { postId, commentId },
      user,
    );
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
    if (!matchedCount) {
      throw new NotFoundException("Comment not found");
    }
  }

  private async findPost(postId: string, user: UserDocument) {
    const privacyFilter = await this._postRepo.getPrivacyFilter(user);
    const post = await this._postRepo.findOneDoc({
      filter: {
        _id: postId,
        ...privacyFilter,
      },
    });
    if (!post) {
      throw new NotFoundException("Post not found");
    }
    return post;
  }

  private async findComment(
    { postId, commentId }: CommentIdParams,
    user: UserDocument,
  ) {
    const post = await this.findPost(postId, user);
    const comment = await this._commentRepo.findOneDoc({
      filter: {
        _id: commentId,
        postId,
      },
    });
    if (!comment) {
      throw new NotFoundException("Comment not found");
    }
    return { post, comment };
  }
}
