import { JwtPayload } from "jsonwebtoken";
import { User } from "../../modules/user/user.model";

/**
 * A signed token is not enough: the account must still exist, must not be deleted, and the token
 * must have been issued after the last password change or reset ("sign out everywhere").
 * One small indexed lookup per request.
 */
export const isSessionValid = async (token: JwtPayload): Promise<boolean> => {
  const userId = token.userId || token.id;
  if (!userId) return false;

  const account = await User.findById(userId).select("isDeleted tokensValidAfter").lean();
  if (!account || account.isDeleted) return false;

  if (account.tokensValidAfter) {
    const issuedAt = typeof token.iat === "number" ? token.iat : 0;
    if (issuedAt < Math.floor(new Date(account.tokensValidAfter).getTime() / 1000)) return false;
  }
  return true;
};

/** Everything signed in before this moment stops working (used on password change/reset). */
export const signOutEverywhere = async (userId: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { tokensValidAfter: new Date() });
};
