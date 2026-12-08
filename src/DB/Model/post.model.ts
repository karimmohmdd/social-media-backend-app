import mongoose, { Schema } from "mongoose";
import { ReactionEnum } from "../../common/enums/post.enum.ts";
import type {
  Post,
  PostReaction,
} from "../../common/interface/post.interface.ts";
import { applySoftDelete } from "./hooks/soft-delete.hook.ts";

const reactionSchema = new Schema<PostReaction>(
  {
    reaction: { type: String, enum: ReactionEnum, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "Users", required: true },
  },
  { _id: false, id: false },
);

const postSchema = new Schema<Post>(
  {
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    deletedAt: { type: Date, select: false },
    reactions: { type: [reactionSchema], default: [] },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Users",
      required: true,
      immutable: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false } },
);

postSchema.index({ createdBy: 1, _id: -1 });
applySoftDelete(postSchema);

export default mongoose.model("Posts", postSchema);
