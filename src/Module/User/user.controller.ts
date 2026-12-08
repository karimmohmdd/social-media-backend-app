import { Router } from "express";
import { successResponse } from "../../Middleware/response.middleware.ts";
import auth, {
  getAuthData,
} from "../../Middleware/authentication.middleware.ts";
import validation, {
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
} from "../../Middleware/validation.middleware.ts";
import { UserService } from "./user.service.ts";
import {
  peoplePageSchema,
  searchUsersSchema,
  updateProfileSchema,
  updateSettingsSchema,
  userIdSchema,
} from "./user.validation.ts";
import type {
  PeoplePage,
  SearchUsersDto,
  UpdateProfileDto,
  UpdateSettingsDto,
  UserIdParams,
} from "./user.validation.ts";
import localUpload from "../../common/utils/multer/multer.config.ts";
import { FileTypesEnum } from "../../common/enums/multer.enum.ts";
import { handelFileMiddleware } from "../../Middleware/multer.middleware.ts";
import { sessionController } from "../Authentication/auth.controller.ts";

const userRouter = Router();
const userService = new UserService();

userRouter.use(sessionController);

userRouter.get("/get-profile", auth(), async (req, res) => {
  successResponse({
    res,
    data: await userService.getOwnProfile(getAuthData(req).user),
  });
});

userRouter.get(
  "/profile/:userId",
  auth(),
  validation(userIdSchema),
  async (req, res) => {
    const { userId } = getValidatedParams<UserIdParams>(req);
    const result = await userService.getProfile(getAuthData(req).user, userId);
    successResponse({ res, data: result });
  },
);

userRouter.patch(
  "/profile",
  auth(),
  validation(updateProfileSchema),
  async (req, res) => {
    const result = await userService.updateProfile(
      getAuthData(req).user,
      getValidatedBody<UpdateProfileDto>(req),
    );
    successResponse({ res, data: result });
  },
);

userRouter.get("/settings", auth(), (req, res) => {
  successResponse({
    res,
    data: userService.getSettings(getAuthData(req).user),
  });
});

userRouter.patch(
  "/settings",
  auth(),
  validation(updateSettingsSchema),
  async (req, res) => {
    const result = await userService.updateSettings(
      getAuthData(req).user,
      getValidatedBody<UpdateSettingsDto>(req),
    );
    successResponse({ res, data: result });
  },
);

userRouter.post(
  "/follow/:userId",
  auth(),
  validation(userIdSchema),
  async (req, res) => {
    const { userId } = getValidatedParams<UserIdParams>(req);
    const result = await userService.follow(getAuthData(req).user, userId);
    successResponse({ res, data: result });
  },
);

userRouter.delete(
  "/follow/:userId",
  auth(),
  validation(userIdSchema),
  async (req, res) => {
    const { userId } = getValidatedParams<UserIdParams>(req);
    await userService.unfollow(getAuthData(req).user, userId);
    successResponse({ res });
  },
);

userRouter.get(
  "/follow-requests",
  auth(),
  validation(peoplePageSchema),
  async (req, res) => {
    const result = await userService.getFollowRequests(
      getAuthData(req).user,
      getValidatedQuery<PeoplePage>(req),
    );
    successResponse({ res, data: result });
  },
);

userRouter.post(
  "/follow-requests/:userId/accept",
  auth(),
  validation(userIdSchema),
  async (req, res) => {
    const { userId } = getValidatedParams<UserIdParams>(req);
    const result = await userService.acceptFollowRequest(
      getAuthData(req).user,
      userId,
    );
    successResponse({ res, data: result });
  },
);

userRouter.delete(
  "/follow-requests/:userId",
  auth(),
  validation(userIdSchema),
  async (req, res) => {
    const { userId } = getValidatedParams<UserIdParams>(req);
    await userService.declineFollowRequest(getAuthData(req).user, userId);
    successResponse({ res });
  },
);

userRouter.get(
  "/search",
  auth(),
  validation(searchUsersSchema),
  async (req, res) => {
    const result = await userService.searchUsers(
      getAuthData(req).user,
      getValidatedQuery<SearchUsersDto>(req),
    );
    successResponse({ res, data: result });
  },
);

userRouter.get(
  "/suggestions",
  auth(),
  validation(peoplePageSchema),
  async (req, res) => {
    const result = await userService.suggestUsers(
      getAuthData(req).user,
      getValidatedQuery<PeoplePage>(req),
    );
    successResponse({ res, data: result });
  },
);

userRouter.post(
  "/upload-profile-pic",
  auth(),
  handelFileMiddleware({
    multerMiddleware: localUpload({
      acceptedFileTypes: FileTypesEnum.image,
      folderName: "User",
    }).single("profilePic"),
    folderName: "User",
    acceptedFileTypes: FileTypesEnum.image,
  }),
  async (req, res) => {
    await userService.uploadProfilePic(getAuthData(req).user, req.file);
    successResponse({ res });
  },
);

export default userRouter;
