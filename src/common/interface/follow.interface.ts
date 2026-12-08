import type { Types } from "mongoose";
import type { FollowStatus } from "../enums/follow.enum.ts";

export interface Follow {
  follower: Types.ObjectId;
  following: Types.ObjectId;
  status: FollowStatus;
}
