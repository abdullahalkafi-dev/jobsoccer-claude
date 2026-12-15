import { StatusCodes } from "http-status-codes";
import AppError from "../../errors/AppError";
import config from "../../config";

export type LinkedInProfile = {
  email: string;
  firstName: string;
  lastName: string;
};

/**
 * Checks a LinkedIn authorization code with LinkedIn itself and returns the profile LinkedIn vouches for.
 * The server never believes an e-mail address sent by the browser: sign-in with LinkedIn only
 * works with a code that LinkedIn accepts, and the e-mail comes from LinkedIn's answer.
 * If the LinkedIn keys are not configured, LinkedIn sign-in is refused (it never falls back to trusting the browser).
 */
export const verifyLinkedInCode = async (
  code: string,
  redirectUri: string
): Promise<LinkedInProfile> => {
  const { client_id, client_secret } = config.linkedin;
  if (!client_id || !client_secret) {
    throw new AppError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "Sign in with LinkedIn is not available right now"
    );
  }

  const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id,
      client_secret,
      redirect_uri: redirectUri,
    }),
  });
  if (!tokenResponse.ok) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "LinkedIn did not accept this sign in. Please try again.");
  }
  const tokenData = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "LinkedIn did not accept this sign in. Please try again.");
  }

  const profileResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!profileResponse.ok) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Could not read your LinkedIn profile. Please try again.");
  }
  const profile = (await profileResponse.json()) as {
    email?: string;
    email_verified?: boolean;
    given_name?: string;
    family_name?: string;
  };

  if (!profile.email || profile.email_verified === false) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Your LinkedIn e-mail address is not verified");
  }

  return {
    email: profile.email.trim().toLowerCase(),
    firstName: profile.given_name || "",
    lastName: profile.family_name || "",
  };
};
