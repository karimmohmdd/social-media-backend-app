import { randomUUID } from "node:crypto";
import {
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { fileTypeFromBuffer } from "file-type";
import { AWS_REGION, AWS_S3_BUCKET } from "../../config/config.ts";
import { UploadPurpose } from "../enums/upload.enum.ts";
import {
  ApplicationException,
  BadRequestException,
  ConflictException,
} from "../types/exceptions.ts";

const MB = 1024 * 1024;
const urlExpiresIn = 5 * 60;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const attachmentTypes = [...imageTypes, "application/pdf"];

export const uploadRules = {
  [UploadPurpose.Profile]: { count: 1, size: 5 * MB, types: imageTypes },
  [UploadPurpose.Cover]: { count: 3, size: 5 * MB, types: imageTypes },
  [UploadPurpose.Post]: { count: 5, size: 10 * MB, types: attachmentTypes },
  [UploadPurpose.Comment]: { count: 5, size: 10 * MB, types: attachmentTypes },
};

const s3Client = AWS_REGION ? new S3Client({ region: AWS_REGION }) : undefined;

function getStorage() {
  if (!s3Client || !AWS_S3_BUCKET) {
    throw new ApplicationException("S3 uploads are not configured", 503);
  }
  return { client: s3Client, bucket: AWS_S3_BUCKET };
}

function s3Status(error: unknown) {
  return error instanceof S3ServiceException
    ? error.$metadata.httpStatusCode
    : undefined;
}

type UploadFile = {
  contentType: string;
  size: number;
};

function validateFile(
  purpose: UploadPurpose,
  { contentType, size }: UploadFile,
) {
  const rule = uploadRules[purpose];
  if (!rule.types.includes(contentType)) {
    throw new BadRequestException("File type is not allowed for this upload");
  }
  if (!Number.isInteger(size) || size < 1 || size > rule.size) {
    throw new BadRequestException("File size is outside the allowed limit");
  }
}

export class S3Service {
  async createUploadForms(
    purpose: UploadPurpose,
    userId: string,
    files: UploadFile[],
  ) {
    if (files.length > uploadRules[purpose].count) {
      throw new BadRequestException("Too many files for this upload");
    }
    for (const file of files) validateFile(purpose, file);

    const { client, bucket } = getStorage();
    return Promise.all(
      files.map(async ({ contentType, size }) => {
        const uploadId = randomUUID();
        const form = await createPresignedPost(client, {
          Bucket: bucket,
          Key: `pending/${purpose}/${userId}/${uploadId}`,
          Fields: { "Content-Type": contentType },
          Conditions: [
            { "Content-Type": contentType },
            ["content-length-range", size, size],
          ],
          Expires: urlExpiresIn,
        });
        return { uploadId, ...form, expiresIn: urlExpiresIn };
      }),
    );
  }

  private async headObject(key: string) {
    const { client, bucket } = getStorage();
    try {
      return await client.send(
        new HeadObjectCommand({ Bucket: bucket, Key: key }),
      );
    } catch (error) {
      if (s3Status(error) === 404) return null;
      throw error;
    }
  }

  async confirmUpload(
    purpose: UploadPurpose,
    userId: string,
    uploadId: string,
  ) {
    const { client, bucket } = getStorage();
    const filePath = `${purpose}/${userId}/${uploadId}`;
    const pendingKey = `pending/${filePath}`;
    const assetKey = `media/${filePath}`;

    if (await this.headObject(assetKey)) return assetKey;

    const file = await this.headObject(pendingKey);
    if (!file?.ETag || !file.ContentType || file.ContentLength === undefined) {
      throw new BadRequestException(
        "Upload the file to S3 before attaching it",
      );
    }
    validateFile(purpose, {
      contentType: file.ContentType,
      size: file.ContentLength,
    });

    try {
      const source = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: pendingKey,
          Range: "bytes=0-8191",
          IfMatch: file.ETag,
        }),
      );
      const header = await source.Body?.transformToByteArray();
      const type =
        header && (await fileTypeFromBuffer(header).catch(() => undefined));
      if (type?.mime !== file.ContentType) {
        throw new BadRequestException(
          "File content does not match its declared type",
        );
      }

      await client.send(
        new CopyObjectCommand({
          Bucket: bucket,
          Key: assetKey,
          CopySource: `${bucket}/${pendingKey}`,
          CopySourceIfMatch: file.ETag,
          IfNoneMatch: "*",
          MetadataDirective: "REPLACE",
          ContentType: file.ContentType,
          ContentDisposition:
            file.ContentType === "application/pdf" ? "attachment" : "inline",
        }),
      );
      return assetKey;
    } catch (error) {
      const status = s3Status(error);
      if (status === 409 || status === 412) {
        if (await this.headObject(assetKey)) return assetKey;
        throw new ConflictException(
          "The upload changed. Retry attaching the file",
        );
      }
      if (status === 404) {
        throw new BadRequestException(
          "Upload the file to S3 before attaching it",
        );
      }
      throw error;
    }
  }

  async confirmUploads(
    purpose: UploadPurpose,
    userId: string,
    uploadIds: string[],
  ) {
    return Promise.all(
      uploadIds.map((id) => this.confirmUpload(purpose, userId, id)),
    );
  }

  async getAssetUrl(key: string): Promise<string>;
  async getAssetUrl(key: string | undefined): Promise<string | undefined>;
  async getAssetUrl(key: string | undefined) {
    if (!key?.startsWith("media/")) return key;

    const { client, bucket } = getStorage();
    const command = new GetObjectCommand({ Bucket: bucket, Key: key });
    return getSignedUrl(client, command, { expiresIn: urlExpiresIn });
  }

  async withAttachments<Data extends { attachmentKeys?: string[] }>(
    document: Data,
  ) {
    const { attachmentKeys = [], ...fields } = document;
    const attachments = await Promise.all(
      attachmentKeys.map(async (key) => ({
        uploadId: key.slice(key.lastIndexOf("/") + 1),
        url: await this.getAssetUrl(key),
      })),
    );
    return { ...fields, attachments };
  }
}

export const s3Service = new S3Service();
