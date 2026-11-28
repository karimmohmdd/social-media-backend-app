import { client } from "../DB/redis.connection.ts";
import type { EmailSubjectEnum } from "./enums/email.enum.ts";

export type EmailKeyOptions = { email: string; subject: EmailSubjectEnum };

type Key = string | { key: string };
type CacheValueOptions = {
  key: string;
  value: string | number | object;
  options?: {
    expiration: { type?: "EX" | "PX" | "EXAT" | "PXAT"; value: number };
    condition?: "NX";
  };
};

// =============================== KEYS SERVICES ==================================

export async function getAllKeys(prefix: string) {
  const escapedPrefix = prefix.replace(/([\\*?[\]])/g, "\\$1");
  const keys: string[] = [];
  for await (const batch of client.scanIterator({
    MATCH: escapedPrefix + "*",
  })) {
    keys.push(...batch);
  }
  return keys;
}

// ========= Email Keys Services =========

export function getEmailBaseKey({ email }: { email: string }) {
  return `User::${email}`;
}

export function getEmailKey({ email, subject }: EmailKeyOptions) {
  return `${getEmailBaseKey({ email })}::${subject}`;
}

export function getTrialsKey({ email, subject }: EmailKeyOptions) {
  return `${getEmailKey({ email, subject })}::Trials`;
}

export function getBannedKey({ email, subject }: EmailKeyOptions) {
  return `${getEmailKey({ email, subject })}::Banned`;
}

// ========= Token Revoke Keys Services =========

export function getBaseRevokeTokenKey({ userId }: { userId: string }) {
  return `User::${userId}::RevokeToken`;
}

export function getRevokeTokenKey({
  userId,
  jti,
}: {
  userId: string;
  jti: string;
}) {
  return `${getBaseRevokeTokenKey({ userId })}::${jti}`;
}

// ====================== Cache Services ======================

export async function setValue({
  key,
  value,
  options = { expiration: { type: "EX", value: 100 } },
}: CacheValueOptions) {
  const { type = "EX", value: duration } = options.expiration;
  const storedValue =
    typeof value === "object" ? JSON.stringify(value) : String(value);
  return client.set(key, storedValue, {
    expiration: { type, value: duration },
    condition: options.condition,
  });
}

export async function getValue(key: Key): Promise<unknown> {
  const result = await client.get(typeof key === "string" ? key : key.key);
  return parseValue(result);
}

export async function getAndDeleteValue(key: string): Promise<unknown> {
  return parseValue(await client.getDel(key));
}

function parseValue(result: string | null): unknown {
  try {
    return result === null ? result : JSON.parse(result);
  } catch {
    return result;
  }
}

export async function deleteIfValueMatches(key: string, value: string) {
  const removed = await client.eval(
    "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0",
    { keys: [key], arguments: [value] },
  );
  return removed === 1;
}

export async function delKey(key: Key | string[]) {
  if (Array.isArray(key)) {
    return key.length ? client.del(key) : 0;
  }

  return client.del(typeof key === "string" ? key : key.key);
}

export async function ttlKey(key: Key) {
  return client.ttl(typeof key === "string" ? key : key.key);
}

export async function isExists(key: Key) {
  return client.exists(typeof key === "string" ? key : key.key);
}

export async function updateValue({ key, value, options }: CacheValueOptions) {
  if (!(await isExists(key))) {
    return 0;
  }

  return setValue({ key, value, options });
}

export async function incrKey({
  key,
  value = 1,
}: {
  key: string;
  value?: number;
}) {
  return client.incrBy(key, value);
}

export async function decrKey({
  key,
  value = 1,
}: {
  key: string;
  value?: number;
}) {
  return client.decrBy(key, value);
}

export async function expireKey({ key, ttl }: { key: string; ttl: number }) {
  return client.expire(key, ttl);
}
