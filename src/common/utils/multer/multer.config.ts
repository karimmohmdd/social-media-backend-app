import multer from "multer";
import type { Options } from "multer";
import { mkdir } from "fs/promises";
import { randomUUID } from "crypto";
import { resolve } from "path";
import { BadRequestException } from "../../types/exceptions.ts";

const localUpload = ({
  acceptedFileTypes = [],
  fileSize = 5,
  folderName = "General",
}: {
  acceptedFileTypes?: string[];
  fileSize?: number;
  folderName?: string;
} = {}) => {
  const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
      const dist = `./assets/${folderName}`;
      await mkdir(resolve(dist), { recursive: true });
      cb(null, dist);
    },
    filename: (req, file, cb) => {
      cb(null, randomUUID() + file.originalname);
    },
  });

  //   const storage = multer.memoryStorage();

  const fileFilter: Options["fileFilter"] = (req, file, cb) => {
    if (
      acceptedFileTypes.length &&
      !acceptedFileTypes.includes(file.mimetype)
    ) {
      cb(new BadRequestException("Invalid File Format"));
      return;
    }
    cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: fileSize * 1024 * 1024 },
  });
};

export default localUpload;
