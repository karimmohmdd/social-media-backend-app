import type { QueryFilter, Types } from "mongoose";
import { DBRepository } from "./base.repository.ts";
import userModel from "../Model/user.model.ts";
import type { User } from "../../common/interface/user.interface.ts";

const discoverableAccount = { confirmEmail: true };

type Page = { page: number; limit: number };

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
}

export class UserRepository extends DBRepository<User, { id: string }> {
  constructor() {
    super(userModel);
  }

  findByEmail(email: string, filter: QueryFilter<User> = {}) {
    return this.findOneDoc({ filter: { ...filter, email } });
  }

  findByGoogleId(googleId: string) {
    return this.findOneDoc({ filter: { googleId } });
  }

  findActiveById(id: string) {
    return this.findOneDoc({ filter: { _id: id, ...discoverableAccount } });
  }

  findPeople(query: string, viewerId: Types.ObjectId, pagination: Page) {
    const names = query.split(/\s+/).map((name) => {
      const prefix = new RegExp("^" + escapeRegExp(name), "i");
      return { $or: [{ firstname: prefix }, { lastname: prefix }] };
    });

    return this.findAndCountAllDoc({
      filter: { ...discoverableAccount, _id: { $ne: viewerId }, $and: names },
      projection: "firstname lastname profilePicPath privacy",
      pagination,
      sort: { firstname: 1, lastname: 1, _id: 1 },
    });
  }

  findSuggestions(excludedIds: Types.ObjectId[], pagination: Page) {
    return this.findAndCountAllDoc({
      filter: { ...discoverableAccount, _id: { $nin: excludedIds } },
      projection: "firstname lastname profilePicPath privacy",
      pagination,
      sort: { createdAt: -1, _id: -1 },
    });
  }
}

export const userRepository = new UserRepository();
