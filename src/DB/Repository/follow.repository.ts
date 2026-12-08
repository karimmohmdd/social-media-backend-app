import type { Types } from "mongoose";
import { DBRepository, isDuplicateKey } from "./base.repository.ts";
import followModel from "../Model/follow.model.ts";
import { FollowStatus } from "../../common/enums/follow.enum.ts";
import type { Follow } from "../../common/interface/follow.interface.ts";

export class FollowRepository extends DBRepository<Follow, { id: string }> {
  constructor() {
    super(followModel);
  }

  findFollow(follower: Types.ObjectId, following: Types.ObjectId) {
    return this.findOneDoc({ filter: { follower, following } });
  }

  async requestFollow(
    follower: Types.ObjectId,
    following: Types.ObjectId,
    status: FollowStatus,
  ) {
    try {
      return await this.model.findOneAndUpdate(
        { follower, following },
        { $setOnInsert: { status } },
        { upsert: true, returnDocument: "after" },
      );
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      const follow = await this.findFollow(follower, following);
      if (!follow) throw error;
      return follow;
    }
  }

  async acceptFollow(follower: Types.ObjectId, following: Types.ObjectId) {
    return this.model.findOneAndUpdate(
      { follower, following, status: FollowStatus.Pending },
      { $set: { status: FollowStatus.Accepted } },
      { returnDocument: "after" },
    );
  }

  findRequests(
    following: Types.ObjectId,
    pagination: { page: number; limit: number },
  ) {
    return this.findAndCountAllDoc({
      filter: { following, status: FollowStatus.Pending },
      pagination,
      sort: { _id: -1 },
    });
  }

  findFollowingIds(follower: Types.ObjectId) {
    return this.model.distinct("following", { follower });
  }

  async findFriendIds(userId: Types.ObjectId) {
    const status = FollowStatus.Accepted;
    const [following, followers] = await Promise.all([
      this.model.distinct("following", { follower: userId, status }),
      this.model.distinct("follower", { following: userId, status }),
    ]);
    const followerIds = new Set(followers.map((id) => id.toString()));
    return following.filter((id) => followerIds.has(id.toString()));
  }
}

export const followRepository = new FollowRepository();
