import type { Schema } from "mongoose";

export function applySoftDelete<Data extends { deletedAt?: Date }>(
  schema: Schema<Data>,
) {
  schema.pre(
    [
      "find",
      "findOne",
      "countDocuments",
      "findOneAndUpdate",
      "updateOne",
      "updateMany",
    ],
    function () {
      this.and([{ deletedAt: null }]);
    },
  );
}
