import type { ClientSession } from "mongoose";
import { DBRepository } from "./base.repository.ts";
import commentModel from "../Model/comment.model.ts";
import type { Comment } from "../../common/interface/comment.interface.ts";

export class CommentRepository extends DBRepository<Comment, { id: string }> {
  constructor() {
    super(commentModel);
  }

  findByPost(postId: string, pagination: { page: number; limit: number }) {
    return this.findAndCountAllDoc({
      filter: { postId },
      pagination,
      sort: { _id: 1 },
    });
  }

  findInPost(postId: string, commentId: string) {
    return this.findOneDoc({ filter: { _id: commentId, postId } });
  }

  async softDeleteByPost(
    postId: string,
    deletedAt: Date,
    session: ClientSession,
  ) {
    return this.model.updateMany(
      { postId },
      { $set: { deletedAt } },
      { session },
    );
  }
}
