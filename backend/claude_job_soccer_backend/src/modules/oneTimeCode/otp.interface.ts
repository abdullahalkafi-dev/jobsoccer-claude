import { Types } from "mongoose";

export type TOneTimeCode = {
  userId: Types.ObjectId;
  reason: "account_verification" | "password_reset";
  oneTimeCodeHash: string;
  expireAt: Date;
  /** Wrong guesses so far; after 5 the code is cancelled. */
  attempts?: number;
};
