import { mkdir, readFile, writeFile, unlink } from "fs/promises";
import { resolve } from "path";
import { fileTypeFromBuffer } from "file-type";
import { BadRequestException } from "../../types/exceptions.ts";
import { randomUUID } from "crypto";
import type { Request } from "express";

type FileOptions = {
  acceptedFileTypes: string[];
  folderName?: string;
};

export async function processFile({
  file,
  acceptedFileTypes,
  folderName = "General",
}: FileOptions & { file: Express.Multer.File }) {
  let fileContent;

  if (file.path) {
    const filePath = file.path;
    fileContent = await readFile(resolve(filePath));
  } else {
    fileContent = file.buffer;
  }

  const actualFileType = await fileTypeFromBuffer(fileContent);

  if (
    !actualFileType ||
    (acceptedFileTypes.length &&
      !acceptedFileTypes.includes(actualFileType.mime))
  ) {
    // delete the already-uploaded file before throwing
    if (file.path) {
      await deleteFile(file.path);
    }
    throw new BadRequestException("Invalid Actual File Format");
  }

  if (!file.path) {
    const dirPath = `./assets/${folderName}`;
    const finalPath = `${dirPath}/${randomUUID()}.${actualFileType.ext}`;

    await mkdir(dirPath, { recursive: true });
    await writeFile(resolve(finalPath), fileContent);

    file.finalPath = finalPath;
  } else {
    file.finalPath = file.path;
  }
}

export async function processFiles({
  files,
  acceptedFileTypes,
  folderName = "General",
}: FileOptions & { files: Express.Multer.File[] }) {
  for (const file of files) {
    await processFile({ file, acceptedFileTypes, folderName });
  }
}

export async function processFields({
  fields,
  acceptedFileTypes,
  folderName = "General",
}: FileOptions & { fields: Record<string, Express.Multer.File[]> }) {
  for (const key of Object.keys(fields)) {
    await processFiles({ files: fields[key], acceptedFileTypes, folderName });
  }
}

export async function deleteUploadedFiles(req: Request) {
  if (req.file) {
    await deleteFile(req.file.finalPath || req.file.path);
  } else if (Array.isArray(req.files)) {
    await Promise.all(req.files.map((f) => deleteFile(f.finalPath || f.path)));
  } else if (req.files && typeof req.files === "object") {
    const allFiles = Object.values(req.files).flat();
    await Promise.all(allFiles.map((f) => deleteFile(f.finalPath || f.path)));
  }
}

export async function deleteFile(filePath: string) {
  try {
    await unlink(resolve(filePath));
  } catch {
    // file may already be gone — ignore
  }
}
