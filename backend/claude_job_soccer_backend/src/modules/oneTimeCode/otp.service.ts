import AppError from "../../errors/AppError";
import {
  OneTimeCodeDto,
  TCreateOneTimeCodeDto,
  TValidateOneTimeCodeDto,
} from "./otp.dto";
import { TOneTimeCode } from "./otp.interface";
import { OneTimeCode } from "./otp.model";
import bcrypt from "bcryptjs";

const MAX_OTP_ATTEMPTS = 5;
const createOtpEntry = async (
  otpEntry: TCreateOneTimeCodeDto
): Promise<Partial<TOneTimeCode>> => {
  const parseResult = OneTimeCodeDto.createOneTimeCodeDto.safeParse(otpEntry);
  if (!parseResult.success) {
    throw new AppError(400, "Invalid OTP entry");
  }

  const oldOtpEntry = await OneTimeCode.findOneAndDelete({
    userId: parseResult.data.userId,
    reason: parseResult.data.reason,
  });

  const hashedOtp = bcrypt.hashSync(parseResult.data.oneTimeCode, 10);

  const newOtpEntry = await OneTimeCode.create({
    userId: parseResult.data.userId,
    reason: parseResult.data.reason,
    oneTimeCodeHash: hashedOtp,
    expireAt: parseResult.data.expireAt,
  });
  if (!newOtpEntry) {
    throw new AppError(500, "Failed to create OTP entry");
  }
  return newOtpEntry;
};

const validateOtp = async ({
  userId,
  reason,
  oneTimeCode,
}: TValidateOneTimeCodeDto): Promise<boolean> => {
  const parseResult = OneTimeCodeDto.validateOneTimeCodeDto.safeParse({
    userId,
    reason,
    oneTimeCode,
  });
  if (!parseResult.success) {
    throw new AppError(400, "Invalid OTP data");
  }

  const otpEntry = await OneTimeCode.findOne({ userId, reason });
  if (!otpEntry) {
    throw new AppError(404, "OTP entry not found", { code: "OTP_INVALID" });
  }
  const isValid = bcrypt.compareSync(oneTimeCode, otpEntry.oneTimeCodeHash);
  if (!isValid) {
    // Five wrong guesses cancel the code, so it cannot be found by trying all 900,000 numbers.
    const attempts = (otpEntry.attempts ?? 0) + 1;
    if (attempts >= MAX_OTP_ATTEMPTS) {
      await OneTimeCode.findByIdAndDelete(otpEntry._id);
      throw new AppError(429, "Too many wrong codes. Please request a new code.", { code: "OTP_INVALID" });
    }
    await OneTimeCode.findByIdAndUpdate(otpEntry._id, { attempts });
    throw new AppError(400, "Invalid OTP", { code: "OTP_INVALID" });
  }
  const expireAt = otpEntry.expireAt ? new Date(otpEntry.expireAt) : null;
  if (expireAt && !isNaN(expireAt.getTime()) && expireAt < new Date()) {
    await OneTimeCode.findByIdAndDelete(otpEntry._id);
    throw new AppError(400, "OTP expired", { code: "OTP_EXPIRED" });
  }

  await OneTimeCode.findByIdAndDelete(otpEntry._id);
  return true;
};

export const OtpService = {
  createOtpEntry,
  validateOtp,
};
