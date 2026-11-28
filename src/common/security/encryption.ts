import CryptoJS from "crypto-js";
import { ENCRYPTION_KEY } from "../../config/config.ts";

export function encryptData({
  value,
  key = ENCRYPTION_KEY,
}: {
  value: string;
  key?: string;
}) {
  return CryptoJS.AES.encrypt(value, key).toString();
}

export function decryptData({
  cipherText,
  key = ENCRYPTION_KEY,
}: {
  cipherText: string;
  key?: string;
}) {
  const bytes = CryptoJS.AES.decrypt(cipherText, key);
  return bytes.toString(CryptoJS.enc.Utf8);
}
