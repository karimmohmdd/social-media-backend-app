import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/types/exceptions.ts";
import { isDuplicateKey } from "../../DB/db.repo.ts";
import { userRepository } from "../../DB/repositories/user.repo.ts";
import { compareHash, hashValue } from "../../common/security/hash.ts";
import { encryptData } from "../../common/security/encryption.ts";
import { createLoginTokens } from "../../common/security/token.security.ts";
import { checkOTP, verifyOTP } from "../../common/utils/email/email.service.ts";
import { EmailSubjectEnum } from "../../common/enums/email.enum.ts";
import emailEvent from "../../common/utils/email/email.event.ts";
import type {
  ConfirmEmailDto,
  EmailDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
} from "./auth.dto.ts";

export async function signup({
  email,
  password,
  phone,
  username,
  gender,
  DOB,
}: SignupDto) {
  if (await userRepository.findByEmail(email)) {
    throw new ConflictException("user already exists");
  }

  try {
    const user = await userRepository.createOneDoc({
      insertedData: {
        email,
        username,
        gender,
        DOB,
        password: await hashValue({ value: password }),
        phone: encryptData({ value: phone }),
      },
    });

    emailEvent.emit("send-otp", {
      email,
      subject: EmailSubjectEnum.CONFIRM_EMAIL,
    });
    return { id: user.id, username: user.username, email: user.email };
  } catch (error) {
    if (isDuplicateKey(error))
      throw new ConflictException("user already exists");
    throw error;
  }
}

export async function login({ email, password }: LoginDto) {
  const user = await userRepository.findByEmail(email);

  if (
    !user?.password ||
    !(await compareHash({ value: password, hashValue: user.password }))
  ) {
    throw new NotFoundException("Invalid password or email");
  }

  if (!user.confirmEmail) {
    throw new BadRequestException("user is not verified");
  }

  return createLoginTokens({ user });
}

export async function confirmEmail({ email, otp }: ConfirmEmailDto) {
  const user = await userRepository.findByEmail(email, { confirmEmail: false });
  if (!user) throw new NotFoundException("Invalid Account");

  await verifyOTP({ email, otp, subject: EmailSubjectEnum.CONFIRM_EMAIL });
  user.confirmEmail = true;
  await userRepository.save(user);
}

export async function sendOtpForgetPassword({ email }: EmailDto) {
  const user = await userRepository.findByEmail(email, { confirmEmail: true });
  if (!user?.password) return;

  await checkOTP({ email, subject: EmailSubjectEnum.FORGOT_PASSWORD });
  emailEvent.emit("send-otp", {
    email,
    subject: EmailSubjectEnum.FORGOT_PASSWORD,
  });
}

export async function verifyForgotPassword(
  { email, otp }: ConfirmEmailDto,
  consume = false,
) {
  const user = await userRepository.findByEmail(email, { confirmEmail: true });
  if (!user?.password) throw new NotFoundException("Invalid Account");

  await verifyOTP(
    { email, otp, subject: EmailSubjectEnum.FORGOT_PASSWORD },
    consume,
  );
  return user;
}

export async function resendConfirmEmail(email: string) {
  const user = await userRepository.findByEmail(email, { confirmEmail: false });
  if (!user) throw new NotFoundException("Invalid Account");

  await checkOTP({ email, subject: EmailSubjectEnum.CONFIRM_EMAIL });
  emailEvent.emit("send-otp", {
    email,
    subject: EmailSubjectEnum.CONFIRM_EMAIL,
  });
}

export async function resetPassword({
  email,
  otp,
  password,
}: ResetPasswordDto) {
  const user = await verifyForgotPassword({ email, otp }, true);
  user.password = await hashValue({ value: password });
  user.changeCredencialesTime = new Date();
  await userRepository.save(user);
}
