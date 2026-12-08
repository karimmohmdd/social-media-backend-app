import type { Types } from "mongoose";

export interface Comment {
  content: string;
  createdBy: Types.ObjectId;
  postId: Types.ObjectId;
  attachmentKeys: string[];
  deletedAt?: Date;
}
