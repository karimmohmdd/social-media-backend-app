import * as z from "zod";
import { LogoutActionEnum } from "../../common/enums/system.enum.ts";
import { ProfilePrivacy } from "../../common/enums/user.enum.ts";
import { validationFields } from "../../common/validation.ts";

export const logoutSchema = () =>
  z.object({
    body: z.object({
      action: z.enum(LogoutActionEnum),
    }),
  });

export const userIdSchema = () =>
  z.object({ params: z.object({ userId: validationFields.id }) });

export type UserIdParams = z.infer<ReturnType<typeof userIdSchema>>["params"];

const pageFields = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export const peoplePageSchema = () => z.object({ query: z.object(pageFields) });
export const searchUsersSchema = () =>
  z.object({
    query: z.object({ ...pageFields, q: z.string().trim().min(1).max(60) }),
  });

export const updateProfileSchema = () =>
  z.object({
    body: z
      .strictObject({
        firstname: z.string().trim().min(1).max(20).optional(),
        lastname: z.string().trim().min(1).max(20).optional(),
        bio: z.string().trim().max(300).optional(),
        phone: validationFields.phone.optional(),
        DOB: validationFields.DOB.optional(),
        gender: validationFields.gender.optional(),
      })
      .refine((data) => Object.keys(data).length > 0, {
        error: "Enter profile changes",
      }),
  });

export const updateSettingsSchema = () =>
  z.object({
    body: z.strictObject({ privacy: z.enum(ProfilePrivacy) }),
  });

export type PeoplePage = z.infer<ReturnType<typeof peoplePageSchema>>["query"];
export type SearchUsersDto = z.infer<
  ReturnType<typeof searchUsersSchema>
>["query"];
export type UpdateProfileDto = z.infer<
  ReturnType<typeof updateProfileSchema>
>["body"];
export type UpdateSettingsDto = z.infer<
  ReturnType<typeof updateSettingsSchema>
>["body"];
