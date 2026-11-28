import * as z from "zod";
import { validationFields } from "../../common/validation.ts";

const loginSchemaBody = (lang: string) =>
  z.object({
    email: validationFields.email(lang),
    password: validationFields.password,
  });

export const loginSchema = (lang: string) =>
  z.object({
    body: loginSchemaBody(lang),
  });

export const signupSchema = (lang: string) =>
  z.object({
    body: loginSchemaBody(lang)
      .extend({
        username: validationFields.username,
        phone: validationFields.phone,
        gender: validationFields.gender.optional(),
        DOB: validationFields.DOB.optional(),
        confirmPassword: validationFields.password,
      })
      .refine(
        (value) => {
          return value.confirmPassword === value.password;
        },
        { error: "Miss Match Password" },
      ),
  });

export const confirmEmailSchema = (lang: string) => {
  return z.object({
    body: z.object({
      email: validationFields.email(lang),
      otp: validationFields.otp,
    }),
  });
};

export const resendConfirmEmailSchema = (lang: string) => {
  return z.object({
    body: z.object({
      email: validationFields.email(lang),
    }),
  });
};

export const forgetPasswordSchema = resendConfirmEmailSchema;

export const verifyForgotPasswordSchema = confirmEmailSchema;

export const googleCallbackSchema = () =>
  z.object({
    query: z
      .object({
        state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
        code: z.string().min(1).max(2048).optional(),
        error: z.string().max(100).optional(),
      })
      .refine(({ code, error }) => Boolean(code) !== Boolean(error)),
  });

export const resetPasswordSchema = (lang: string) => {
  return z.object({
    body: z
      .object({
        email: validationFields.email(lang),
        otp: validationFields.otp,
        password: validationFields.password,
        confirmPassword: validationFields.password,
      })
      .refine((value) => value.confirmPassword === value.password, {
        error: "Confirm Password Miss Match Password",
      }),
  });
};
