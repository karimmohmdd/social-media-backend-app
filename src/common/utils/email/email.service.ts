import {
  getEmailKey,
  getBannedKey,
  getTrialsKey,
  getValue,
  incrKey,
  isExists,
  setValue,
  ttlKey,
  deleteIfValueMatches,
} from "../../cache.service.ts";
import type { EmailKeyOptions } from "../../cache.service.ts";
import type { SendMailOptions } from "nodemailer";
import { compareHash, hashValue } from "../../security/hash.ts";
import generateOtp from "../../otp.ts";
import transporter from "./email.config.ts";
import { EmailTemplate } from "./email.template.ts";
import { BadRequestException } from "../../types/exceptions.ts";
import { EMAIL_USER } from "../../../config/config.ts";

const otpTTL = 3 * 60;

export async function sendMail({
  to,
  cc,
  bcc,
  subject,
  html,
  attachments,
}: SendMailOptions) {
  await transporter.sendMail({
    from: EMAIL_USER
      ? { name: "Social Media", address: EMAIL_USER }
      : undefined,
    to,
    cc,
    bcc,
    subject,
    html,
    attachments,
  });
}

export async function sendOTP({ email, subject }: EmailKeyOptions) {
  const otp = generateOtp();
  const key = getEmailKey({ email, subject });
  const hashedOTP = await hashValue({ value: otp });

  const stored = await setValue({
    key,
    value: hashedOTP,
    options: { expiration: { value: otpTTL }, condition: "NX" },
  });
  if (!stored) return;

  try {
    await sendMail({
      to: email,
      subject,
      html: EmailTemplate[subject](otp),
    });
  } catch (error) {
    await deleteIfValueMatches(key, hashedOTP);
    throw error;
  }

  const trialsKey = getTrialsKey({ email, subject });
  await setValue({
    key: trialsKey,
    value: 0,
    options: { expiration: { value: 20 * 60 }, condition: "NX" },
  });
  await incrKey({ key: trialsKey });
}

export async function verifyOTP(
  { email, subject, otp }: EmailKeyOptions & { otp: string },
  consume = true,
) {
  const key = getEmailKey({ email, subject });
  const hashedOTP = await getValue(key);
  if (typeof hashedOTP !== "string") {
    throw new BadRequestException("OTP Expired");
  }

  const attemptsKey = `${key}::Attempts::${hashedOTP}`;
  await setValue({
    key: attemptsKey,
    value: 0,
    options: { expiration: { value: otpTTL }, condition: "NX" },
  });
  const attempts = await incrKey({ key: attemptsKey });
  if (attempts > 5) {
    throw new BadRequestException("Too many OTP attempts. Request a new code");
  }
  if (!(await compareHash({ value: otp, hashValue: hashedOTP }))) {
    throw new BadRequestException("Invalid OTP");
  }
  if (consume && !(await deleteIfValueMatches(key, hashedOTP))) {
    throw new BadRequestException("OTP Expired");
  }
}

export async function checkOTP({ email, subject }: EmailKeyOptions) {
  const oldOTP_TTL = await ttlKey(getEmailKey({ email, subject }));

  if (oldOTP_TTL > 0) {
    throw new BadRequestException(
      `OTP Code Already Sent, Please Check Your Inbox or Wait ${oldOTP_TTL} Seconds`,
    );
  }

  const isBanned = await isExists(getBannedKey({ email, subject }));

  if (isBanned) {
    throw new BadRequestException("Too many attempts, please try again later");
  }

  const userTrials = await getValue(getTrialsKey({ email, subject }));

  if (typeof userTrials === "number" && userTrials >= 2) {
    await setValue({
      key: getBannedKey({ email, subject }),
      value: 0,
      options: { expiration: { value: 15 * 60 } },
    });
    throw new BadRequestException("Too many attempts, please try again later");
  }
}
