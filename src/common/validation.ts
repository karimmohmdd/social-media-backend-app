import { GenderEnum } from "./enums/user.enum.ts";
import { z } from "zod";
import { SystemLanguageEnum } from "./enums/system.enum.ts";
import { Types } from "mongoose";

export const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export const validationFields = {
  username: z
    .string()
    .trim()
    .max(41)
    .refine(
      (value) => {
        const [firstname, ...rest] = value.split(/\s+/);
        const lastname = rest.join(" ");
        return (
          firstname.length > 0 &&
          firstname.length <= 20 &&
          lastname.length > 0 &&
          lastname.length <= 20
        );
      },
      { error: "Enter a first and last name, up to 20 characters each" },
    ),
  email: (lang: string) =>
    z
      .email({
        error:
          lang == SystemLanguageEnum.EN
            ? "email is required must follow this pattern email@email.com"
            : "البريد الالكتروني مطلوب يجب ان يتبع هذا النمط email@email.com",
      })
      .transform((email) => email.toLowerCase()),
  password: z
    .string()
    .regex(/((?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&* ]).{8,16})$/g),
  phone: z.e164(),
  gender: z.enum(GenderEnum),
  DOB: z.iso
    .date()
    .transform((date) => new Date(date))
    .or(z.date()),
  otp: z.string().regex(/^\d{6}$/),
  id: z.string().refine(
    (value) => {
      return Types.ObjectId.isValid(value);
    },
    { error: "Invalid ObjectId" },
  ),
};
