import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JwtTokenPayload } from '../interfaces/user.interface';
import otpService from '../services/otpService';
import * as mailgunService from '../services/mailGunServices';
import googleAuthService from '../services/googleAuthService';
import FacebookAuthService from "../services/FaceBookAuthService";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

// Generate Tokens
export const generateTokens = async (user: any) => {
  const payload = { id: user.id, email: user.email, role: user.role };

  const accessToken = jwt.sign(payload, JWT_SECRET || "", { expiresIn: "24m" });
  const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET || "", { expiresIn: "7d" });

  return { accessToken, refreshToken };
};

export const sendOtp = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    // Check if email is provided
    if (!email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email is required'
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'User already exists with this email'
      );
    }

    // Generate OTP and save it
    const otpData = await otpService.createOtp(email);

    // In a real-world scenario, you would send this OTP via Mailgun
    const isEmailSent = await mailgunService.sendOtpEmail(email, otpData.otp);
    // TODO: Integrate Mailgun to send the OTP
    if (!isEmailSent) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Failed to send OTP email'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'OTP sent successfully',
      { message: 'Please check your email for the OTP' }
    );
  } catch (error) {
    console.error('Error sending OTP:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to send OTP',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const verifyOtp = async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;

    // Check if both email and OTP are provided
    if (!email || !otp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email and OTP are required'
      );
    }

    // Verify the OTP
    const isValidOtp = await otpService.verifyOtp(email, otp);

    if (!isValidOtp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Invalid or expired OTP'
      );
    }

    // Mark this email as verified (without deleting the OTP yet)
    await otpService.deleteOtp(email);

    // We'll keep the OTP for the signup process to verify

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'OTP verified successfully',
      { verified: true }
    );
  } catch (error) {
    console.error('Error verifying OTP:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to verify OTP',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const signup = async (req: Request, res: Response) => {
  try {
    const { userData, email, otp } = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'User already exists with this email'
      );
    }

    // Verify the OTP one more time before signup
    const isValidOtp = await otpService.verifyOtp(email, otp);

    if (!isValidOtp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email not verified or verification expired'
      );
    }

    if (userData.fullName === undefined || userData.fullName.trim() === "" || !userData.fullName) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Full name is required'
      );
    }
    if (userData.password === undefined || userData.password.trim() === "" || !userData.password || userData.password.length < 6) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Password is required and must be at least 6 characters long'
      );
    }

    // Hash password
    // Default to a placeholder if no password provided (required by schema)
    let hashedPassword = 'NO_PASSWORD_PROVIDED';
    if (userData.password) {
      const salt = await bcrypt.genSalt(10);
      hashedPassword = await bcrypt.hash(userData.password, salt);
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        fullName: userData.fullName,
        email: email,
        password: hashedPassword,
        termsAccepted: userData.termsAccepted || false,
        loginMethod: "email",
        ...(userData.googleId && { googleId: userData.googleId }),
        ...(userData.facebookId && { facebookId: userData.facebookId }),
        ...(userData.instagramId && { instagramId: userData.instagramId }),
        ...(userData.appleId && { appleId: userData.appleId }),
        ...(userData.avatarUrl && { avatarUrl: userData.avatarUrl }),
        ...(userData.role && { role: userData.role }),
        ...(userData.bioText && { bioText: userData.bioText }),
        ...(userData.interests && { interests: userData.interests }),
        ...(userData.skills && { skills: userData.skills }),
        bioCompleted: userData.bioCompleted || false,
      }
    });
    //  Create default Bronze level
    await prisma.userLevel.create({
      data: {
        userId: user.id,
        level: "Bronze",
      },
    });
    // Auto-join default community if user is pilot
    if (user.role === 'pilot') {
      const defaultCommunity = await prisma.community.findFirst({
        where: { isDefaultCommunity: true }
      });

      if (defaultCommunity) {
        await prisma.communityMember.create({
          data: {
            communityId: defaultCommunity.id,
            userId: user.id,
            role: 'member'
          }
        });

        await prisma.community.update({
          where: { id: defaultCommunity.id },
          data: { memberCount: { increment: 1 } }
        });
      }
    }

    // Delete the OTP after successful signup
    await otpService.deleteOtp(email);

    // Generate tokens
    const tokens = await generateTokens(user);

    // Remove password from response
    const { password, ...userWithoutPassword } = user;

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'User registered successfully',
      { user: userWithoutPassword, tokens }
    );
  } catch (error) {
    console.error('Error in signup:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to register user',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'User not found'
      );
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password || '');
    if (!isValidPassword) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'Invalid credentials'
      );
    }

    // Generate tokens
    const tokens = await generateTokens(user);

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Login successful',
      { user: userWithoutPassword, tokens }
    );
  } catch (error) {
    console.error('Error in login:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to login',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const resendOtp = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    // Check if email is provided
    if (!email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email is required'
      );
    }

    // Check if a user with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'User already exists with this email'
      );
    }

    // Generate new OTP and save it
    const otpData = await otpService.createOtp(email);

    // In a real-world scenario, you would send this OTP via Mailgun
    const isEmailSent = await mailgunService.sendOtpEmail(email, otpData.otp);

    if (!isEmailSent) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Failed to send OTP email'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'OTP resent successfully',
      { message: 'Please check your email for the OTP' }
    );
  } catch (error) {
    console.error('Error in resending OTP:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to resend OTP',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Social login methods
export const googleLogin = async (req: Request, res: Response) => {
  try {
    const { idToken, role } = req.body;

    if (!idToken) {
      return sendResponse(res, 400, "Google ID token is required");
    }
    // Verify Google token
    let googleUser;
    try {
      googleUser = await googleAuthService.verifyGoogleToken(idToken);
    } catch (err: any) {
      console.error("Google token verification failed:", err);
      return sendResponse(res, 401, "Invalid Google token", null, err.message);
    }

    const { id: googleId, email, name, picture } = googleUser;
    // Validate email
    if (!email || typeof email !== "string") {
      return sendResponse(res, 400, "Google account missing email");
    }
    //check for exist
    let user = await prisma.user.findUnique({
      where: { email },
    });

    if (user) {
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleId,
            loginMethod: "google",
            ...(user.avatarUrl ? {} : { avatarUrl: picture || null }),
          },
        });
      }
    } else {
      user = await prisma.user.create({
        data: {
          email: email,
          fullName: name || "Google User",
          password: "NO_PASSWORD_SOCIAL_LOGIN",
          googleId,
          avatarUrl: picture || null,
          loginMethod: "google",
          termsAccepted: true,
          role: role
        },
      });

      // Auto-join default community if user is pilot
      if (role === 'pilot') {
        const defaultCommunity = await prisma.community.findFirst({
          where: { isDefaultCommunity: true }
        });

        if (defaultCommunity) {
          await prisma.communityMember.create({
            data: {
              communityId: defaultCommunity.id,
              userId: user.id,
              role: 'member'
            }
          });

          await prisma.community.update({
            where: { id: defaultCommunity.id },
            data: { memberCount: { increment: 1 } }
          });
        }
      }
    }
    const tokens = await generateTokens(user);
    // Remove password from response
    const { password, ...cleanUser } = user;
    // Determine if this is a new user
    const isNewUser = user.createdAt.getTime() === user.updatedAt.getTime();
    return sendResponse(res, HTTP_STATUS.CREATED, "Google login success", {
      user: cleanUser,
      tokens,
      isNewUser,
    });
  } catch (err: any) {
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Unable to login with Google",
      null,
      err.message || "Unknown error"
    );
  }
};

//for facebook login
export const facebookLogin = async (req: Request, res: Response) => {
  try {
    const { accessToken, role } = req.body;

    if (!accessToken) {
      return sendResponse(res, 400, "Access token required");
    }
    const fbUser = await FacebookAuthService.verifyFacebookToken(accessToken);

    const { id: facebookId, email, name, picture } = fbUser;

    if (!email) {
      return sendResponse(res, 400, "Facebook account does not have email");
    }

    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          facebookId,
          role: role,
          fullName: name,
          avatarUrl: picture?.data?.url || null,
          password: "NO_PASSWORD_SOCIAL_LOGIN",
          loginMethod: "facebook",
          termsAccepted: true
        }
      });

      // Auto-join default community if user is pilot
      if (role === 'pilot') {
        const defaultCommunity = await prisma.community.findFirst({
          where: { isDefaultCommunity: true }
        });

        if (defaultCommunity) {
          await prisma.communityMember.create({
            data: {
              communityId: defaultCommunity.id,
              userId: user.id,
              role: 'member'
            }
          });

          await prisma.community.update({
            where: { id: defaultCommunity.id },
            data: { memberCount: { increment: 1 } }
          });
        }
      }
    }

    // Generate app JWT
    const tokens = await generateTokens(user);

    const { password, ...safeUser } = user;

    return sendResponse(res, HTTP_STATUS.OK, "Facebook login successful", {
      user: safeUser,
      tokens
    });
  } catch (err: any) {
    return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER, err?.message, null);
  }
};

//for instagram
export const instagramLogin = async (req: Request, res: Response) => {
  try {
    const { instagramId, email, fullName, avatarUrl } = req.body;

    if (!instagramId || !email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Instagram ID and email are required'
      );
    }

    // Check if user already exists with this email
    let user = await prisma.user.findUnique({
      where: { email }
    });

    if (user) {
      // If user exists but doesn't have instagramId, update it
      if (!user.instagramId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { instagramId, loginMethod: 'instagram' }
        });
      }
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email,
          fullName: fullName || 'Instagram User',
          password: 'NO_PASSWORD_SOCIAL_LOGIN', // Placeholder for required field
          instagramId,
          avatarUrl: avatarUrl || null,
          loginMethod: 'instagram',
          termsAccepted: true, // Assuming terms are accepted via Instagram flow
        }
      });
    }

    // Generate token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: '24h' }
    );

    // Remove password from response
    const { password, ...userWithoutPassword } = user;

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Instagram login successful',
      { user: userWithoutPassword, token }
    );
  } catch (error) {
    console.error('Error in Instagram login:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to login with Instagram',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const appleLogin = async (req: Request, res: Response) => {
  // try {
  //   const { idToken } = req.body;

  //   if (!idToken) {
  //     return sendResponse(res, HTTP_STATUS.BAD_REQUEST, 'Apple id_token is required');
  //   }

  //   const appleUser = await AppleAuthService.verifyAppleToken(idToken);

  //   if (!appleUser.appleId || !appleUser.email) {
  //     return sendResponse(res, HTTP_STATUS.BAD_REQUEST, 'Unable to extract Apple user info');
  //   }


  //   let user = await prisma.user.findUnique({
  //     where: { email: String(appleUser.email) }
  //   });

  //   if (user) {
  //     if (!user.appleId) {
  //       user = await prisma.user.update({
  //         where: { id: user.id },
  //         data: { appleId: appleUser.appleId, loginMethod: 'apple' }
  //       });
  //     }
  //   } else {
  //     user = await prisma.user.create({
  //       data: {
  //         email: String(appleUser.email),
  //         fullName: String(appleUser.fullName || 'Apple User'),
  //         password: 'NO_PASSWORD_SOCIAL_LOGIN',
  //         appleId: appleUser.appleId,
  //         // avatarUrl: avatarUrl || null,
  //         loginMethod: 'apple',
  //         termsAccepted: true,
  //       }
  //     });
  //   }

  //   // 3️⃣ Generate JWT
  //   const token = jwt.sign(
  //     { id: user.id, email: user.email, role: user.role },
  //     process.env.JWT_SECRET as string,
  //     { expiresIn: '24h' }
  //   );

  //   const { password, ...userWithoutPassword } = user;

  //   return sendResponse(
  //     res,
  //     HTTP_STATUS.OK,
  //     'Apple login successful',
  //     { user: userWithoutPassword, token }
  //   );

  // } catch (error) {
  //   console.error('Error in Apple login:', error);
  //   return sendResponse(
  //     res,
  //     HTTP_STATUS.BAD_REQUEST,
  //     'Unable to login with Apple',
  //     null,
  //     error instanceof Error ? error.message : 'Unknown error'
  //   );
  // }
};

export const refreshToken = async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Refresh token is required'
      );
    }

    // Verify and decode the refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET as string) as JwtTokenPayload;
    if (!decoded) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'Invalid refresh token'
      );
    }

    // Generate a new access token
    const newAccessToken = jwt.sign(
      { id: decoded.id, email: decoded.email, role: decoded.role },
      process.env.JWT_SECRET as string,
      { expiresIn: '24m' }
    );

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Token refreshed successfully',
      { accessToken: newAccessToken }
    );
  } catch (error) {
    console.error('Error refreshing token:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to refresh token',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Forgot Password - Send OTP to email
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    // Check if email is provided
    if (!email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email is required'
      );
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'No account found with this email'
      );
    }

    // Generate OTP and save it
    const otpData = await otpService.createOtp(email);

    // Send password reset email
    const isEmailSent = await mailgunService.sendPasswordResetEmail(email, otpData.otp);

    if (!isEmailSent) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Failed to send password reset email'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Password reset OTP sent successfully',
      { message: 'Please check your email for the password reset code' }
    );
  } catch (error) {
    console.error('Error in forgot password:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to process forgot password request',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Verify Reset OTP (optional intermediate step)
export const verifyResetOtp = async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;

    // Check if both email and OTP are provided
    if (!email || !otp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email and OTP are required'
      );
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'User not found'
      );
    }

    // Verify the OTP
    const isValidOtp = await otpService.verifyOtp(email, otp);

    if (!isValidOtp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Invalid or expired OTP'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'OTP verified successfully',
      { verified: true, message: 'You can now reset your password' }
    );
  } catch (error) {
    console.error('Error verifying reset OTP:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to verify OTP',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Reset Password with OTP verification
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { email, otp, newPassword } = req.body;

    // Validate inputs
    if (!email || !otp || !newPassword) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Email, OTP, and new password are required'
      );
    }

    // Validate password strength
    if (newPassword.length < 6) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Password must be at least 6 characters long'
      );
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'User not found'
      );
    }

    // Verify the OTP
    const isValidOtp = await otpService.verifyOtp(email, otp);

    if (!isValidOtp) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Invalid or expired OTP'
      );
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update user's password
    await prisma.user.update({
      where: { email },
      data: { password: hashedPassword }
    });

    // Delete the OTP after successful password reset
    await otpService.deleteOtp(email);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Password reset successfully',
      { message: 'You can now login with your new password' }
    );
  } catch (error) {
    console.error('Error resetting password:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to reset password',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

//for me api 

export const me = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, 'User not authenticated');
    }

    const userId = req.user.id;

    // Fetch user from database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        loginMethod: true,
        bannerUrl: true,
        bioText: true,
        interests: true,
        skills: true,
        bioCompleted: true,
        termsAccepted: true,
        role: true,
        location: true,
        // occupation: true,
        createdAt: true,
        updatedAt: true,
        userLevels: true

      },
    });

    if (!user) {
      return sendResponse(res, HTTP_STATUS.NOT_FOUND, 'User not found');
    }

    // Send user profile
    return sendResponse(res, HTTP_STATUS.OK, 'User profile fetched successfully', user);
  } catch (error: any) {
    console.error('Error fetching user profile:', error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      'Unable to fetch user profile',
      null,
      error.message || 'Unknown error'
    );
  }
}

//change password 

export const changePassword = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        "User not authenticated"
      );
    }

    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Old password and new password are required"
      );
    }
    // Fetch user
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        "User not found"
      );
    }
    // Compare old password
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Old password is incorrect"
      );
    }
    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    // Update password
    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword },
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      "Password updated successfully"
    );
  } catch (error) {
    console.error("Error changing password:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Something went wrong",
      null,
      error instanceof Error ? error.message : "Unknown error"
    );
  }
};