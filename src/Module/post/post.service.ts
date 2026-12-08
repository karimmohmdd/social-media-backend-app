import type { UserDocument } from "../../DB/Model/user.model.ts";
import { CommentRepository } from "../../DB/Repository/comment.repository.ts";
import { PostRepository } from "../../DB/Repository/post.repository.ts";
import type { ReactionEnum } from "../../common/enums/post.enum.ts";
import {
  ForbiddenException,
  NotFoundException,
} from "../../common/types/exceptions.ts";
import type { CreatePostDto, ListPostsDto, UpdatePostDto } from "./post.dto.ts";

export class PostService {
  private readonly _postRepo = new PostRepository();
  private readonly _commentRepo = new CommentRepository();

  async createPost({ content }: CreatePostDto, user: UserDocument) {
    return this._postRepo.createOneDoc({
      insertedData: { content, createdBy: user._id },
    });
  }

  async getMyPosts(query: ListPostsDto, user: UserDocument) {
    return this._postRepo.findByAuthor(user._id, query);
  }

  async getPost(postId: string) {
    const post = await this._postRepo.findByIdDoc({ id: postId });
    if (!post) throw new NotFoundException("Post not found");
    return post;
  }

  async react(postId: string, reaction: ReactionEnum, user: UserDocument) {
    const post = await this._postRepo.react(postId, reaction, user._id);
    if (!post) throw new NotFoundException("Post not found");
    return post;
  }

  async updatePost(
    postId: string,
    { content }: UpdatePostDto,
    user: UserDocument,
  ) {
    const post = await this.getPost(postId);
    if (!post.createdBy.equals(user._id)) {
      throw new ForbiddenException("Only the post owner can update this post");
    }

    const updatedPost = await this._postRepo.findOneAndUpdateDoc({
      filter: { _id: postId, createdBy: user._id },
      update: { $set: { content } },
    });
    if (!updatedPost) throw new NotFoundException("Post not found");
    return updatedPost;
  }

  async deletePost(postId: string, user: UserDocument) {
    const post = await this.getPost(postId);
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
      if (!matchedCount) throw new NotFoundException("Post not found");
      await this._commentRepo.softDeleteByPost(postId, deletedAt, session);
    });
  }
}
