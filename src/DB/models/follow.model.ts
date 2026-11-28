import mongoose, { Schema } from "mongoose";
import type { Types } from "mongoose";

export enum FollowStatus {
  Pending = "pending",
  Accepted = "accepted",
}

export interface Follow {
  follower: Types.ObjectId;
  following: Types.ObjectId;
  status: FollowStatus;
}

const followSchema = new Schema<Follow>(
  {
    follower: { type: Schema.Types.ObjectId, ref: "Users", required: true },
    following: { type: Schema.Types.ObjectId, ref: "Users", required: true },
    status: { type: String, enum: FollowStatus, required: true },
  },
  { timestamps: true },
);

followSchema.index({ follower: 1, following: 1 }, { unique: true });
followSchema.index({ following: 1, status: 1, _id: -1 });

export default mongoose.model("Follows", followSchema);
