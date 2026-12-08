import mongoose, { Schema } from "mongoose";
import type { Comment } from "../../common/interface/comment.interface.ts";
import { applySoftDelete } from "./hooks/soft-delete.hook.ts";

const commentSchema = new Schema<Comment>(
  {
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    attachmentKeys: [String],
    deletedAt: { type: Date, select: false },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Users",
      required: true,
      immutable: true,
    },
    postId: {
      type: Schema.Types.ObjectId,
      ref: "Posts",
      required: true,
      immutable: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false } },
);

commentSchema.index({ postId: 1, _id: 1 });
applySoftDelete(commentSchema);

export default mongoose.model("Comments", commentSchema);
