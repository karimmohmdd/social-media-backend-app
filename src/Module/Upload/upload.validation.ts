import * as z from "zod";
import { UploadPurpose } from "../../common/enums/upload.enum.ts";

export const uploadIdSchema = z.uuid();
export const uploadIdsSchema = (max: number) =>
  z
    .array(uploadIdSchema)
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length);

export const uploadFormSchema = () =>
  z.object({
    body: z.strictObject({
      purpose: z.enum(UploadPurpose),
      files: z
        .array(
          z.strictObject({
            contentType: z.string().min(1).max(50),
            size: z.number().int().positive(),
          }),
        )
        .min(1)
        .max(5),
    }),
  });

export type UploadFormDto = z.infer<
  ReturnType<typeof uploadFormSchema>
>["body"];
