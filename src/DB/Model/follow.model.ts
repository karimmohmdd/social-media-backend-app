import mongoose, { Schema } from "mongoose";
import { FollowStatus } from "../../common/enums/follow.enum.ts";
import type { Follow } from "../../common/interface/follow.interface.ts";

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
