import mongoose, { Schema } from "mongoose";
import {
  GenderEnum,
  ProfilePrivacy,
  RoleEnum,
} from "../../common/enums/user.enum.ts";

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

const userSchema = new Schema<User>(
  {
    firstname: {
      type: String,
      minlength: 1,
      maxlength: 20,
      required: true,
    },
    lastname: {
      type: String,
      minlength: 1,
      maxlength: 20,
      required: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    password: {
      type: String,
      required: function (this: User) {
        return !this.googleId;
      },
    },
    googleId: { type: String, unique: true, sparse: true },
    phone: String,
    gender: {
      type: Number,
      enum: [GenderEnum.Male, GenderEnum.Female],
      default: GenderEnum.Male,
    },
    role: {
      type: Number,
      enum: [RoleEnum.User, RoleEnum.Admin],
      default: RoleEnum.User,
    },
    DOB: Date,
    confirmEmail: {
      type: Boolean,
      default: false,
    },
    privacy: {
      type: String,
      enum: ProfilePrivacy,
      default: ProfilePrivacy.Public,
    },
    bio: { type: String, trim: true, maxlength: 300 },
    profilePicPath: String,
    coverPicPath: [String],
    deletedAt: Date,
    changeCredencialesTime: Date,
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
  },
);

userSchema
  .virtual("username")
  .get(function () {
    return `${this.firstname} ${this.lastname}`;
  })
  .set(function (val: string) {
    const [firstname, ...rest] = val.trim().split(/\s+/);
    this.firstname = firstname;
    this.lastname = rest.join(" ");
  });

const userModel = mongoose.model("Users", userSchema);

export type UserDocument = InstanceType<typeof userModel>;

export default userModel;
