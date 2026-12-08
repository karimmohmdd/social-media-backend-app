import type { Types } from "mongoose";
import type { ReactionEnum } from "../enums/post.enum.ts";

export interface PostReaction {
  reaction: ReactionEnum;
  createdBy: Types.ObjectId;
}

export interface Post {
  content: string;
  createdBy: Types.ObjectId;
  deletedAt?: Date;
  reactions: PostReaction[];
}
