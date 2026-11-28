import EventEmitter from "node:events";
import { sendOTP } from "./email.service.ts";
import type { EmailKeyOptions } from "../../cache.service.ts";

export const emailEvent = new EventEmitter<{ "send-otp": [EmailKeyOptions] }>();

emailEvent.on("send-otp", async ({ email, subject }) => {
  try {
    await sendOTP({ email, subject });
  } catch (error) {
    console.log(`Error While sending Email to ${email}`);
  }
});

export default emailEvent;
