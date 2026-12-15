import { StatusCodes } from "http-status-codes";
import { JwtPayload, Secret } from "jsonwebtoken";

import AppError from "../../errors/AppError";

import bcrypt from "bcryptjs";
import {
  LoginProvider,
  TAuthResetPassword,
  TChangePassword,
  TLoginData,
  TVerifyEmail,
} from "./auth.interface";
import { CandidateRole, EmployerRole, TBaseUser } from "../user/user.interface";
import { User } from "../user/user.model";
import { Auth } from "./auth.model";
import { jwtHelper } from "../../shared/util/jwtHelper";
import config from "../../config";
import mongoose from "mongoose";
import { generateOTP } from "../../shared/util/generateOTP";
import { emailSender } from "../../shared/email/email.sender";
import { emailTemplate } from "../../shared/email/email.template";
import { OtpService } from "../oneTimeCode/otp.service";
import { ResetToken } from "../resetToken/resetToken.model";
import { generateCryptoToken } from "../../shared/util/generateCryptoToken";
import { OneTimeCode } from "../oneTimeCode/otp.model";
import { logger } from "../../shared/logger/logger";
import { DEFAULT_LANG, isLang, Lang } from "../../shared/i18n";
import { verifyLinkedInCode } from "../../shared/util/linkedinVerify";
import { signOutEverywhere } from "../../shared/util/sessionCheck";

export type TCreateUser = {
  firstName: string;
  lastName: string;
  email: string;
  role: CandidateRole | EmployerRole;
  password: string;
  loginProvider: LoginProvider;
  userType?: string;
  /** Language of the signup request (en, es, fr); saved on the user and used for e-mails. */
  language?: Lang;
};

const getUserType = (
  role: CandidateRole | EmployerRole,
  userType?: string
): string => {
  // If userType is explicitly provided, use it
  if (userType) {
    return userType;
  }

  // Check if the role exists in CandidateRole enum
  const isCandidateRole = Object.values(CandidateRole).includes(
    role as CandidateRole
  );
  const isEmployerRole = Object.values(EmployerRole).includes(
    role as EmployerRole
  );

  if (isCandidateRole && isEmployerRole) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Ambiguous role. Please specify user type explicitly."
    );
  }

  if (isCandidateRole) {
    return "candidate";
  } else if (isEmployerRole) {
    return "employer";
  }

  throw new AppError(StatusCodes.BAD_REQUEST, "Invalid user role");
};

// signup
const createUser = async (
  user: TCreateUser,
  options: { verifiedByLinkedIn?: boolean } = {}
) => {
  // A LinkedIn account may only be created or entered after the server has checked the sign-in with LinkedIn.
  // Without that check anyone could take over any account just by knowing its e-mail address.
  if (user.loginProvider === LoginProvider.LINKEDIN && !options.verifiedByLinkedIn) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Please use the Continue with LinkedIn button to sign in with LinkedIn"
    );
  }
  // Use transaction to prevent race conditions
  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const existingUser = await User.findOne({ email: user.email }).session(
        session
      );

      if (user.loginProvider === LoginProvider.LINKEDIN) {
        if (existingUser) {
          // Return existing user for LinkedIn
          const accessToken = jwtHelper.createToken(
            {
              id: existingUser._id,
              role: existingUser.role,
              email: existingUser.email,
              userType: existingUser.userType,
            },
            (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
            config.jwt.jwt_expire_in || "1d"
          );
          return { accessToken, user: existingUser };
        }

        const authEntry = await Auth.create(
          [
            {
              email: user.email,
              password: "",
              loginProvider: user.loginProvider,
            },
          ],
          { session }
        );

        if (!authEntry[0]) {
          throw new AppError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            "Auth creation failed"
          );
        }

        const userType = getUserType(user.role, user.userType);

        const newUser = await User.create(
          [
            {
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              role: user.role,
              userType: userType,
              language: isLang(user.language) ? user.language : DEFAULT_LANG,
              isVerified: true,
              authId: authEntry[0]._id,
            },
          ],
          { session }
        );

        if (!newUser[0]) {
          throw new AppError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            "User creation failed"
          );
        }

        const accessToken = jwtHelper.createToken(
          {
            id: newUser[0]._id,
            role: newUser[0].role,
            email: newUser[0].email,
            userType: newUser[0].userType,
          },
          (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
          config.jwt.jwt_expire_in || "1d"
        );

        return { accessToken, user: newUser[0] };
      } else {
        // Email provider flow
        if (existingUser && existingUser.isVerified === true) {
          throw new AppError(
            StatusCodes.BAD_REQUEST,
            "User already exists with email"
          );
        }

        if (existingUser?.isVerified === false) {
          // Delete the existing unverified user and auth
          await Promise.all([
            User.findByIdAndDelete(existingUser._id).session(session),
            Auth.findByIdAndDelete(existingUser.authId).session(session),
            OneTimeCode.findOneAndDelete({
              userId: existingUser._id.toString(),
            }).session(session),
          ]);
        }

        const hashPassword = await bcrypt.hash(
          user.password,
          Number(config.bcrypt_salt_rounds) || 10
        );

        const authEntry = await Auth.create(
          [
            {
              email: user.email,
              password: hashPassword,
              loginProvider: user.loginProvider || LoginProvider.EMAIL,
            },
          ],
          { session }
        );

        if (!authEntry[0]) {
          throw new AppError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            "Auth creation failed"
          );
        }

        const userType = getUserType(user.role, user.userType);

        const newUser = await User.create(
          [
            {
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              role: user.role,
              userType: userType,
              language: isLang(user.language) ? user.language : DEFAULT_LANG,
              authId: authEntry[0]._id,
            },
          ],
          { session }
        );

        if (!newUser[0]) {
          throw new AppError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            "User creation failed"
          );
        }
        const accessToken = jwtHelper.createToken(
          {
            id: newUser[0]._id,
            role: newUser[0].role,
            email: newUser[0].email,
            userType: newUser[0].userType,
          },
          (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
          config.jwt.jwt_expire_in || "1d"
        );

        const otp = generateOTP();
        logger.info("mail sending for account verification", { userId: newUser[0]._id.toString() });
        const emailHtml = emailTemplate.createAccount({
          email: newUser[0].email,
          name: newUser[0].firstName,
          otp: otp,
          theme: "theme-green",
          expiresIn: 30,
          lang: isLang(user.language) ? user.language : DEFAULT_LANG,
        });
        await OtpService.createOtpEntry({
          userId: newUser[0]._id.toString(),
          expireAt: new Date(Date.now() + 30 * 60000),
          oneTimeCode: otp,
          reason: "account_verification",
        });

        emailSender.sendEmail(emailHtml);
        return { user: newUser[0], accessToken };
      }
    });
    
    return result;
  } finally {
    await session.endSession();
  }
};

// login
const loginUser = async (payload: TLoginData, lang?: Lang) => {
  const { email, password, loginProvider } = payload;

  // Ensure loginProvider is valid
  if (!loginProvider) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Login provider is required"
    );
  }

  if (loginProvider === LoginProvider.LINKEDIN) {
    // The e-mail address comes from LinkedIn, never from the browser.
    if (!payload.linkedinCode || !payload.redirectUri) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        "Please use the Continue with LinkedIn button to sign in with LinkedIn"
      );
    }
    const linkedIn = await verifyLinkedInCode(payload.linkedinCode, payload.redirectUri);
    const linkedInEmail = linkedIn.email;
    const existingUser = await User.findOne({ email: linkedInEmail });

    if (existingUser) {
      // Check if user was created with the same login provider
      const auth = await Auth.findOne({ email: linkedInEmail });
      if (auth && auth.loginProvider !== LoginProvider.LINKEDIN) {
        throw new AppError(
          StatusCodes.BAD_REQUEST,
          `This account was created using ${auth.loginProvider}. Please login with ${auth.loginProvider}.`
        );
      }

      const accessToken = jwtHelper.createToken(
        {
          id: existingUser._id,
          role: existingUser.role,
          email: existingUser.email,
          userType: existingUser.userType,
        },
        (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
        config.jwt.jwt_expire_in || "1d"
      );
      return { accessToken, user: existingUser };
    } else {
      if (!payload.role) {
        throw new AppError(
          StatusCodes.BAD_REQUEST,
          "Account does not exist. Please sign up first.",
          { code: "ACCOUNT_NOT_FOUND" }
        );
      }

      const createUserPayload: TCreateUser = {
        firstName: linkedIn.firstName,
        lastName: linkedIn.lastName,
        email: linkedInEmail,
        role: payload.role,
        loginProvider: LoginProvider.LINKEDIN,
        password: "",
        userType: payload.userType,
        language: lang,
      };

      return createUser(createUserPayload, { verifiedByLinkedIn: true });
    }
  } else if (loginProvider === LoginProvider.EMAIL || loginProvider === "email") {
    if (!password) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Password is required");
    }
    let auth = await Auth.findOne({ email });
    const isExistingUser = await User.findOne({ email });

    if (!isExistingUser) {
      throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
    }

    if (!auth) {
      // Never create credentials from a login attempt: that would let anyone claim the account.
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        "Password is incorrect! If you forgot it, use Forgot password."
      );
    }

    // Check if user was created with the same login provider
    if (auth.loginProvider !== LoginProvider.EMAIL) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        `This account was created using ${auth.loginProvider}. Please login with ${auth.loginProvider}.`
      );
    }

    // const hashedPassword = auth.password;
    const isPasswordMatch =
      !!auth.password && (await bcrypt.compare(password, auth.password));

    if (!isPasswordMatch) {
      throw new AppError(StatusCodes.BAD_REQUEST, "Password is incorrect!");
    }

    const accessToken = jwtHelper.createToken(
      {
        id: isExistingUser._id,
        role: isExistingUser.role,
        email: isExistingUser.email,
        userType: isExistingUser.userType,
      },
      (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
      config.jwt.jwt_expire_in || "1d"
    );
    return { accessToken, user: isExistingUser };
  } else {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Invalid login provider. Must be 'email' or 'linkedin'"
    );
  }
};

const forgetPasswordToDB = async (email: string, lang?: Lang) => {
  const isExistUser = await User.findOne({ email });
  if (!isExistUser) {
    throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  //send mail
  const otp = generateOTP();
  const value = {
    otp,
    email: isExistUser.email,
    name: isExistUser.firstName!,
    expiresIn: 30,
    lang: isLang(isExistUser.language) ? isExistUser.language : lang,
    theme: "theme-red" as
      | "theme-green"
      | "theme-red"
      | "theme-purple"
      | "theme-orange"
      | "theme-blue",
  };
  const forgetPassword = emailTemplate.resetPassword(value);

  emailSender.sendEmail(forgetPassword);

  //save to DB
  await OtpService.createOtpEntry({
    userId: isExistUser._id.toString(),
    expireAt: new Date(Date.now() + 30 * 60000),
    oneTimeCode: otp,
    reason: "password_reset",
  });
  return { message: "OTP sent to your email" };
};

//verify email
const verifyEmailToDB = async (payload: TVerifyEmail) => {
  const { email, oneTimeCode } = payload;
  const isExistUser = await User.findOne({ email });
  if (!isExistUser) {
    throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  if (!oneTimeCode) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Please give the otp, check your email we send a code"
    );
  }
  const isOtpValid = await OtpService.validateOtp({
    userId: isExistUser._id.toString(),
    oneTimeCode,
    reason: payload.reason || "account_verification",
  });
  if (!isOtpValid) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid or expired OTP", { code: "OTP_INVALID" });
  }
  //create token ;

  let data = null;
  let message = "Account verified successfully";
  if (payload.reason != "account_verification") {
    const createToken = generateCryptoToken();
    await ResetToken.create({
      user: isExistUser._id,
      token: createToken,
      expireAt: new Date(Date.now() + 30 * 60000),
    });
    message =
      "Verification Successful: Please securely store and utilize this code for reset password";
    data = createToken;
  } else {
    await User.findByIdAndUpdate(isExistUser._id, { isVerified: true });

    // Generate access token for account verification
    const accessToken = jwtHelper.createToken(
      {
        id: isExistUser._id,
        role: isExistUser.role,
        email: isExistUser.email,
        userType: isExistUser.userType,
      },
      (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
      config.jwt.jwt_expire_in || "1d"
    );

    data = { accessToken };
  }

  return { data, message };
};

//forget password
const resetPasswordToDB = async (
  token: string,
  payload: TAuthResetPassword
) => {
  const { newPassword } = payload;
  //isExist token
  const resetToken = await ResetToken.isExistToken(token);
  if (!resetToken) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "You are not authorized");
  }

  //validity check
  const isValid = await ResetToken.isExpireToken(token);
  if (!isValid) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Token expired, Please click again to the forget password"
    );
  }

  const hashPassword = await bcrypt.hash(
    newPassword,
    Number(config.bcrypt_salt_rounds || 10)
  );

  const updateData = {
    password: hashPassword,
  };

  const userId = resetToken.user;
  const isExistUser = await User.findById(userId);
  if (!isExistUser) {
    throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  if (!isExistUser.authId) {
    throw new AppError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Auth entry missing for user"
    );
  }
  await Auth.findByIdAndUpdate(isExistUser.authId, updateData, { new: true });
  // Invalidate the reset token after successful use
  await ResetToken.findOneAndDelete({ token });
  // A reset means the old password may be known to someone else: end every old session.
  await signOutEverywhere(isExistUser._id.toString());

  return { message: "Password reset successfully" };
};

const changePasswordToDB = async (
  user: JwtPayload,
  payload: TChangePassword
) => {
  const { currentPassword, newPassword } = payload;
  const isExistUser = await User.findById(user.id).select("authId");
  let authEntry = await Auth.findById(isExistUser?.authId);
  if (!isExistUser) {
    throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  if (!authEntry) {
    authEntry = await Auth.create({
      email: isExistUser.email,
      password: await bcrypt.hash(
        payload.newPassword,
        Number(config.bcrypt_salt_rounds || 10)
      ),
      loginProvider: LoginProvider.EMAIL
    });
    return null;
  }
  //check current password is correct
  const isPasswordMatched =
    !!authEntry.password &&
    (await bcrypt.compare(currentPassword, authEntry.password));
  if (!isPasswordMatched) {
    throw new AppError(StatusCodes.BAD_REQUEST, "incorrect current password");
  }

  //newPassword and current password
  if (currentPassword === newPassword) {
    throw new AppError(
      StatusCodes.BAD_REQUEST,
      "Please give different password from current password"
    );
  }

  //hash password
  const hashPassword = await bcrypt.hash(
    newPassword,
    Number(config.bcrypt_salt_rounds || 10)
  );

  const updateData = {
    password: hashPassword,
  };
  await Auth.findByIdAndUpdate(authEntry._id, updateData, { new: true });
  //TODO: send email notification about password change

  // End every old session, and give this device a fresh token so the user stays signed in here.
  await signOutEverywhere(String(isExistUser._id));
  const fullUser = await User.findById(isExistUser._id).select("role email userType");
  const accessToken = fullUser
    ? jwtHelper.createToken(
        {
          id: fullUser._id,
          role: fullUser.role,
          email: fullUser.email,
          userType: fullUser.userType,
        },
        (config.jwt.jwt_secret as Secret) || "JWT_SECRET",
        config.jwt.jwt_expire_in || "1d"
      )
    : null;
  return accessToken ? { accessToken } : null;
};

const deleteAccountToDB = async (user: JwtPayload) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const result = await User.findByIdAndUpdate(
        user.id,
        { isDeleted: true },
        { new: true, session },
      );

      if (!result) {
        throw new AppError(StatusCodes.NOT_FOUND, 'No User found');
      }

      if (result.email) {
        await Auth.deleteMany({ email: result.email }, { session });
      }
    });

    return null;
  } finally {
    await session.endSession();
  }
};

//resend otp
const resendOtp = async ({
  email,
  reason,
  lang,
}: {
  email: string;
  reason: string;
  lang?: Lang;
}) => {
  const isExistUser = await User.findOne({
    email,
  });
  if (!isExistUser) {
    throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  //send mail
  const otp = generateOTP();
  const value = {
    otp,
    email: isExistUser.email,
    name: isExistUser.firstName!,
    theme: "theme-blue" as
      | "theme-green"
      | "theme-red"
      | "theme-purple"
      | "theme-orange"
      | "theme-blue",
    expiresIn: 30,
    lang: isLang(isExistUser.language) ? isExistUser.language : lang,
  };
  if (reason === "account_verification") {
    const createAccount = emailTemplate.createAccount(value);
    emailSender.sendEmail(createAccount);
  }
  if (reason === "password_reset") {
    const resetPassword = emailTemplate.resetPassword(value);
    emailSender.sendEmail(resetPassword);
  }

  //save to DB
  await OtpService.createOtpEntry({
    userId: isExistUser._id.toString(),
    expireAt: new Date(Date.now() + 30 * 60000),
    oneTimeCode: otp,
    reason: reason as "account_verification" | "password_reset",
  });
  return null;
};

export const AuthService = {
  createUser,
  verifyEmailToDB,
  loginUser,
  forgetPasswordToDB,
  resetPasswordToDB,
  changePasswordToDB,
  deleteAccountToDB,
  resendOtp,
};
