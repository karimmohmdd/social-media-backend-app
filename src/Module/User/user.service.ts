import { JWT_ACCESS_EXPIRES_IN } from "../../config/config.ts";
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnAuthorizedException,
} from "../../common/types/exceptions.ts";
import {
  createLoginTokens,
  revokeToken,
} from "../../common/security/token.security.ts";
import type { TokenPayload } from "../../common/security/token.security.ts";
import type { UserDocument } from "../../DB/Model/user.model.ts";
import { LogoutActionEnum } from "../../common/enums/system.enum.ts";
import { ProfilePrivacy } from "../../common/enums/user.enum.ts";
import { FollowStatus } from "../../common/enums/follow.enum.ts";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";
import { s3Service } from "../../common/services/s3.service.ts";
import { userRepository } from "../../DB/Repository/user.repository.ts";
import { followRepository } from "../../DB/Repository/follow.repository.ts";
import { decryptData, encryptData } from "../../common/security/encryption.ts";
import {
  delKey,
  getAllKeys,
  getBaseRevokeTokenKey,
} from "../../common/cache.service.ts";
import type {
  PeoplePage,
  SearchUsersDto,
  UpdateProfileDto,
  UpdateSettingsDto,
} from "./user.validation.ts";

async function profileCard(user: UserDocument) {
  return {
    id: user.id,
    username: user.username,
    firstname: user.firstname,
    lastname: user.lastname,
    profilePicPath: await s3Service.getAssetUrl(user.profilePicPath),
    privacy: user.privacy ?? ProfilePrivacy.Public,
  };
}

function getCoverUrls(user: UserDocument) {
  const keys = user.coverPicPath ?? [];
  return Promise.all(keys.map((key) => s3Service.getAssetUrl(key)));
}

export class UserService {
  async getOwnProfile(user: UserDocument) {
    return {
      ...(await profileCard(user)),
      bio: user.bio,
      coverPicPath: await getCoverUrls(user),
      email: user.email,
      phone: user.phone ? decryptData({ cipherText: user.phone }) : undefined,
      DOB: user.DOB,
      gender: user.gender,
      role: user.role,
      confirmEmail: user.confirmEmail,
    };
  }

  async getProfile(viewer: UserDocument, userId: string) {
    if (viewer._id.equals(userId)) return this.getOwnProfile(viewer);

    const user = await this.getTargetUser(userId);
    const follow = await followRepository.findFollow(viewer._id, user._id);
    if (
      user.privacy === ProfilePrivacy.Private &&
      follow?.status !== FollowStatus.Accepted
    ) {
      throw new ForbiddenException("This profile is private");
    }

    return {
      ...(await profileCard(user)),
      bio: user.bio,
      coverPicPath: await getCoverUrls(user),
      followStatus: follow?.status ?? null,
    };
  }

  async updateProfile(
    user: UserDocument,
    { phone, profileUploadId, coverUploadIds, ...profile }: UpdateProfileDto,
  ) {
    user.set(profile);
    if (phone !== undefined) {
      user.phone = encryptData({ value: phone });
    }
    if (profileUploadId !== undefined) {
      user.profilePicPath = profileUploadId
        ? await s3Service.confirmUpload(
            UploadPurpose.Profile,
            user.id,
            profileUploadId,
          )
        : undefined;
    }
    if (coverUploadIds !== undefined) {
      user.coverPicPath = await s3Service.confirmUploads(
        UploadPurpose.Cover,
        user.id,
        coverUploadIds,
      );
    }
    await userRepository.save(user);
    return this.getOwnProfile(user);
  }

  getSettings(user: UserDocument) {
    return { privacy: user.privacy ?? ProfilePrivacy.Public };
  }

  async updateSettings(user: UserDocument, { privacy }: UpdateSettingsDto) {
    user.privacy = privacy;
    await userRepository.save(user);
    return this.getSettings(user);
  }

  async follow(user: UserDocument, userId: string) {
    if (user._id.equals(userId)) {
      throw new BadRequestException("You cannot follow your own account");
    }

    const target = await this.getTargetUser(userId);
    const initialStatus =
      target.privacy === ProfilePrivacy.Private
        ? FollowStatus.Pending
        : FollowStatus.Accepted;
    const follow = await followRepository.requestFollow(
      user._id,
      target._id,
      initialStatus,
    );
    return { userId: target.id, status: follow.status };
  }

  async unfollow(user: UserDocument, userId: string) {
    await followRepository.deleteDoc({ follower: user._id, following: userId });
  }

  async getFollowRequests(user: UserDocument, pagination: PeoplePage) {
    const { data, count } = await followRepository.findRequests(
      user._id,
      pagination,
    );
    return {
      data: data.map((request) => ({ userId: request.follower.toString() })),
      count,
    };
  }

  async acceptFollowRequest(user: UserDocument, userId: string) {
    const follower = await this.getTargetUser(userId);
    const follow = await followRepository.acceptFollow(follower._id, user._id);
    if (!follow) throw new NotFoundException("Follow request not found");
    return { userId: follower.id, status: follow.status };
  }

  async declineFollowRequest(user: UserDocument, userId: string) {
    await followRepository.deleteDoc({
      follower: userId,
      following: user._id,
      status: FollowStatus.Pending,
    });
  }

  async searchUsers(user: UserDocument, { q, ...pagination }: SearchUsersDto) {
    const { data, count } = await userRepository.findPeople(
      q,
      user._id,
      pagination,
    );
    return { data: await Promise.all(data.map(profileCard)), count };
  }

  async suggestUsers(user: UserDocument, pagination: PeoplePage) {
    const followingIds = await followRepository.findFollowingIds(user._id);
    const { data, count } = await userRepository.findSuggestions(
      [user._id, ...followingIds],
      pagination,
    );
    return { data: await Promise.all(data.map(profileCard)), count };
  }

  private async getTargetUser(userId: string) {
    const user = await userRepository.findActiveById(userId);
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async rotateToken(payload: TokenPayload) {
    const tokenExpiryDate = payload.iat + JWT_ACCESS_EXPIRES_IN;
    const currentDate = Date.now() / 1000;

    if (tokenExpiryDate > currentDate) {
      throw new BadRequestException("Old Token Still Valid");
    }

    const newTokens = createLoginTokens({
      payload: { sub: payload.sub, role: payload.aud[0] },
      refreshExpiresIn: payload.exp - Math.floor(currentDate),
    });

    if (!(await revokeToken(payload))) {
      throw new UnAuthorizedException("Refresh token has already been used");
    }

    return newTokens;
  }

  async logout(
    payload: TokenPayload,
    user: UserDocument,
    action: LogoutActionEnum,
  ) {
    switch (action) {
      case LogoutActionEnum.ONE:
        await revokeToken(payload);
        break;

      case LogoutActionEnum.ALL:
        user.changeCredencialesTime = new Date();
        await userRepository.save(user);
        const userTokenKeys = await getAllKeys(
          getBaseRevokeTokenKey({ userId: payload.sub }),
        );
        await delKey(userTokenKeys);
        break;

      default:
        break;
    }
  }

  async uploadProfilePic(user: UserDocument, file?: Express.Multer.File) {
    if (!file?.finalPath) {
      throw new BadRequestException("Profile picture is required");
    }
    user.profilePicPath = file.finalPath;
    await userRepository.save(user);
  }
}
