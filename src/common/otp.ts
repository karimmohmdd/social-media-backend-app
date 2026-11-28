import { randomInt } from "crypto";

function generateOtp() {
  return randomInt(100000, 1000000);
}

export default generateOtp;
