import type { Types } from "mongoose";
import type { PrivacyEnum, ReactionEnum } from "../enums/post.enum.ts";

export interface PostReaction {
  reaction: ReactionEnum;
  createdBy: Types.ObjectId;
}

export interface Post {
  content: string;
  privacy: PrivacyEnum;
  createdBy: Types.ObjectId;
  deletedAt?: Date;
  reactions: PostReaction[];
  attachmentKeys: string[];
}
