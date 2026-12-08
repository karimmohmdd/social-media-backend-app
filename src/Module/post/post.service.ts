import type { UserDocument } from "../../DB/Model/user.model.ts";
import { CommentRepository } from "../../DB/Repository/comment.repository.ts";
import { PostRepository } from "../../DB/Repository/post.repository.ts";
import type { PrivacyEnum, ReactionEnum } from "../../common/enums/post.enum.ts";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";
import { s3Service } from "../../common/services/s3.service.ts";
import {
  ForbiddenException,
  NotFoundException,
} from "../../common/types/exceptions.ts";
import type { CreatePostDto, ListPostsDto, UpdatePostDto } from "./post.dto.ts";

export class PostService {
  private readonly _postRepo = new PostRepository();
  private readonly _commentRepo = new CommentRepository();

  async createPost(
    { content, privacy, attachmentUploadIds = [] }: CreatePostDto,
    user: UserDocument,
  ) {
    const attachmentKeys = await s3Service.confirmUploads(
      UploadPurpose.Post,
      user.id,
      attachmentUploadIds,
    );
    const post = await this._postRepo.createOneDoc({
      insertedData: { content, privacy, attachmentKeys, createdBy: user._id },
    });
    return s3Service.withAttachments(post.toJSON());
  }

  async getMyPosts(query: ListPostsDto, user: UserDocument) {
    const { data, count } = await this._postRepo.findByAuthor(user._id, query);
    const posts = await Promise.all(
      data.map((post) => s3Service.withAttachments(post.toJSON())),
    );
    return { data: posts, count };
  }

  async getPost(postId: string, user: UserDocument) {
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
    return s3Service.withAttachments(post.toJSON());
  }

  private async findPost(postId: string) {
    const post = await this._postRepo.findByIdDoc({ id: postId });
    if (!post) {
      throw new NotFoundException("Post not found");
    }
    return post;
  }

  async react(postId: string, reaction: ReactionEnum, user: UserDocument) {
    const post = await this._postRepo.react(postId, reaction, user);
    if (!post) {
      throw new NotFoundException("Post not found");
    }
    return s3Service.withAttachments(post.toJSON());
  }

  async updatePost(
    postId: string,
    { content, privacy, attachmentUploadIds }: UpdatePostDto,
    user: UserDocument,
  ) {
    const post = await this.findPost(postId);
    if (!post.createdBy.equals(user._id)) {
      throw new ForbiddenException("Only the post owner can update this post");
    }

    const changes: {
      content?: string;
      privacy?: PrivacyEnum;
      attachmentKeys?: string[];
    } = {};
    if (content !== undefined) {
      changes.content = content;
    }
    if (privacy !== undefined) {
      changes.privacy = privacy;
    }
    if (attachmentUploadIds !== undefined) {
      changes.attachmentKeys = await s3Service.confirmUploads(
        UploadPurpose.Post,
        user.id,
        attachmentUploadIds,
      );
    }
    const updatedPost = await this._postRepo.findOneAndUpdateDoc({
      filter: { _id: postId, createdBy: user._id },
      update: { $set: changes },
    });
    if (!updatedPost) {
      throw new NotFoundException("Post not found");
    }
    return s3Service.withAttachments(updatedPost.toJSON());
  }

  async deletePost(postId: string, user: UserDocument) {
    const post = await this.findPost(postId);
    if (!post.createdBy.equals(user._id)) {
      throw new ForbiddenException("Only the post owner can delete this post");
    }

    await this._postRepo.transaction(async (session) => {
      const deletedAt = new Date();
      const { matchedCount } = await this._postRepo.updateDoc({
        filter: { _id: postId, createdBy: user._id },
        update: { $set: { deletedAt } },
        session,
      });
      if (!matchedCount) {
        throw new NotFoundException("Post not found");
      }
      await this._commentRepo.softDeleteByPost(postId, deletedAt, session);
    });
  }
}
