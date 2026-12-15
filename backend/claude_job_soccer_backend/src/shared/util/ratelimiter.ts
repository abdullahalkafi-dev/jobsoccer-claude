import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // limit each IP to 10000 requests per window
  standardHeaders: true,
  legacyHeaders: false,
});

/** One counter per visitor AND per e-mail address, so guessing one account's password or code is slowed down. */
const perAccountKey = (req: Request): string => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  return `${ipKeyGenerator(req.ip ?? "")}|${email}`;
};

const tooMany = {
  success: false,
  statusCode: 429,
  message: "Too many attempts. Please wait a few minutes and try again.",
};

/** Sign in, sign up and code checks: 15 tries per 15 minutes for the same e-mail from the same place. */
export const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: perAccountKey,
  message: tooMany,
});

/** Anything that sends an e-mail (new code, forgot password): 5 per 15 minutes per e-mail and place. */
export const sendCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: perAccountKey,
  message: tooMany,
});

export default rateLimiter;
