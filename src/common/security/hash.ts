import bcrypt from "bcrypt";
import argon2 from "argon2";
import { SALT_ROUND } from "../../config/config.ts";
import { HashToolEnum } from "../enums/hashTool.enum.ts";

export async function hashValue({
  value,
  saltRound = SALT_ROUND,
  tool = HashToolEnum.BCRYPT,
}: {
  value: string | number;
  saltRound?: number;
  tool?: HashToolEnum;
}) {
  const text = String(value);

  switch (tool) {
    case HashToolEnum.BCRYPT:
      return bcrypt.hash(text, saltRound);
    case HashToolEnum.ARGON:
      return argon2.hash(text);
  }
}

export async function compareHash({
  value,
  hashValue,
  tool = HashToolEnum.BCRYPT,
}: {
  value: string;
  hashValue: string;
  tool?: HashToolEnum;
}) {
  switch (tool) {
    case HashToolEnum.BCRYPT:
      return bcrypt.compare(value, hashValue);
    case HashToolEnum.ARGON:
      return argon2.verify(hashValue, value);
  }
}
