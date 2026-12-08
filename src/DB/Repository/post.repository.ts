import type { ClientSession, Types } from "mongoose";
import type { ReactionEnum } from "../../common/enums/post.enum.ts";
import { DBRepository } from "./base.repository.ts";
import postModel from "../Model/post.model.ts";
import type { Post } from "../../common/interface/post.interface.ts";

export class PostRepository extends DBRepository<Post, { id: string }> {
  constructor() {
    super(postModel);
  }

  findByAuthor(
    createdBy: Types.ObjectId,
    pagination: { page: number; limit: number },
  ) {
    return this.findAndCountAllDoc({
      filter: { createdBy },
      pagination,
      sort: { _id: -1 },
    });
  }

  react(postId: string, reaction: ReactionEnum, createdBy: Types.ObjectId) {
    const currentReactions = { $ifNull: ["$reactions", []] };
    const isUsersReaction = { $eq: ["$$item.createdBy", createdBy] };
    const newReaction = { reaction, createdBy };

    const previousReaction = {
      $first: {
        $filter: { input: currentReactions, as: "item", cond: isUsersReaction },
      },
    };
    const addReaction = { $concatArrays: ["$$reactions", [newReaction]] };
    const removeReaction = {
      $filter: {
        input: "$$reactions",
        as: "item",
        cond: { $not: [isUsersReaction] },
      },
    };
    const replaceReaction = {
      $map: {
        input: "$$reactions",
        as: "item",
        in: { $cond: [isUsersReaction, newReaction, "$$item"] },
      },
    };

    const reactions = {
      $let: {
        vars: { reactions: currentReactions, previousReaction },
        in: {
          $switch: {
            branches: [
              {
                case: {
                  $eq: [{ $ifNull: ["$$previousReaction", null] }, null],
                },
                then: addReaction,
              },
              {
                case: { $eq: ["$$previousReaction.reaction", reaction] },
                then: removeReaction,
              },
            ],
            default: replaceReaction,
          },
        },
      },
    };

    return this.findOneAndUpdateDoc({
      filter: { _id: postId },
      update: [{ $set: { reactions } }],
    });
  }

  transaction<Result>(operation: (session: ClientSession) => Promise<Result>) {
    return this.model.db.transaction(operation);
  }

  async lockForComment(postId: string, session: ClientSession) {
    // Write to the parent so a concurrent deletion cannot leave an orphan comment.
    return this.model.findOneAndUpdate(
      { _id: postId },
      { $inc: { __v: 1 } },
      { session, timestamps: false, projection: "_id" },
    );
  }
}
