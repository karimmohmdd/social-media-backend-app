import type {
  GenderEnum,
  ProfilePrivacy,
  RoleEnum,
} from "../enums/user.enum.ts";

export interface User {
  firstname: string;
  lastname: string;
  username?: string;
  email: string;
  password?: string;
  googleId?: string;
  phone?: string;
  gender: GenderEnum;
  role: RoleEnum;
  DOB?: Date;
  confirmEmail: boolean;
  privacy?: ProfilePrivacy;
  bio?: string;
  profilePicPath?: string;
  coverPicPath: string[];
  deletedAt?: Date;
  changeCredencialesTime?: Date;
}
