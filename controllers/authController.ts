import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { IUser, JwtTokenPayload } from '../interfaces/user.interface';
import otpService from '../services/otpService';
import * as mailgunService from '../services/mailGunServices';
import googleAuthService from '../services/googleAuthService';
import { detectPlatform, isPlatformSupported } from '../utils/platformDetection';

// Send OTP to email for verification before signup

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
        fullName: userData.fullName, // Required field
        email: email, // Using the destructured email
        password: hashedPassword,
        termsAccepted: userData.termsAccepted || false, // Default to false if undefined
        loginMethod: "email", // Since this is email signup
        // Optional fields - omit if undefined
        ...(userData.googleId && { googleId: userData.googleId }),
        ...(userData.facebookId && { facebookId: userData.facebookId }),
        ...(userData.instagramId && { instagramId: userData.instagramId }),
        ...(userData.appleId && { appleId: userData.appleId }),
        ...(userData.avatarUrl && { avatarUrl: userData.avatarUrl }),
        ...(userData.role && { role: userData.role }),
        ...(userData.bioText && { bioText: userData.bioText }),
        ...(userData.interests && { interests: userData.interests }),
        ...(userData.skills && { skills: userData.skills }),
        bioCompleted: userData.bioCompleted || false
      },
    });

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
    const { idToken, accessToken, platform } = req.body;

    // Validate required fields
    if (!idToken && !accessToken) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Google ID token or access token is required'
      );
    }

    // Detect platform
    const platformInfo = detectPlatform(req);
    
    if (!isPlatformSupported(platformInfo.platform)) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Unsupported platform. Please specify platform as web, android, or ios'
      );
    }

    // Validate environment variables
    if (!googleAuthService.validateEnvironment()) {
      return sendResponse(
        res,
        HTTP_STATUS.INTERNAL_SERVER,
        'Google OAuth configuration is incomplete'
      );
    }

    let googleUserInfo;

    try {
      // Verify Google token
      if (idToken) {
        googleUserInfo = await googleAuthService.verifyGoogleToken(idToken, req);
      } else if (accessToken) {
        googleUserInfo = await googleAuthService.verifyAccessToken(accessToken);
      }
    } catch (error) {
      console.error('Google token verification failed:', error);
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'Invalid Google token',
        null,
        error instanceof Error ? error.message : 'Token verification failed'
      );
    }

    if (!googleUserInfo) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Failed to retrieve user information from Google'
      );
    }

    const { id: googleId, email, name: fullName, picture: avatarUrl, verified_email } = googleUserInfo;

    // Check if user already exists with this email
    let user = await prisma.user.findUnique({
      where: { email }
    });

    if (user) {
      // If user exists but doesn't have googleId, update it (account linking)
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { 
            googleId, 
            loginMethod: 'google',
            // Update avatar if not set
            ...(user.avatarUrl ? {} : { avatarUrl })
          }
        });
      } else if (user.googleId !== googleId) {
        // Handle case where Google ID doesn't match (potential security issue)
        return sendResponse(
          res,
          409, // CONFLICT status code
          'Account conflict: This email is associated with a different Google account'
        );
      }
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email,
          fullName: fullName || 'Google User',
          password: 'NO_PASSWORD_SOCIAL_LOGIN', // Placeholder for required field
          googleId,
          avatarUrl: avatarUrl || null,
          loginMethod: 'google',
          termsAccepted: true, // Assuming terms are accepted via Google flow
        }
      });
    }

    // Generate tokens using existing function
    const tokens = await generateTokens(user);

    // Remove password from response
    const { password, ...userWithoutPassword } = user;

    // Determine if this is a new user
    const isNewUser = user.createdAt.getTime() === user.updatedAt.getTime();
    
    return sendResponse(
      res,
      HTTP_STATUS.OK,
      isNewUser ? 'Google signup successful' : 'Google login successful',
      { 
        
        user: userWithoutPassword, 
        tokens,
        platform: platformInfo.platform,
        isNewUser: isNewUser,
        requiresProfileCompletion: isNewUser && !user.bioCompleted
      }
    );
  } catch (error) {
    console.error('Error in Google login:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to login with Google',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

export const facebookLogin = async (req: Request, res: Response) => {
  try {
    const { facebookId, email, fullName, avatarUrl } = req.body;

    if (!facebookId || !email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Facebook ID and email are required'
      );
    }

    // Check if user already exists with this email
    let user = await prisma.user.findUnique({
      where: { email }
    });

    if (user) {
      // If user exists but doesn't have facebookId, update it
      if (!user.facebookId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { facebookId, loginMethod: 'facebook' }
        });
      }
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email,
          fullName: fullName || 'Facebook User',
          password: 'NO_PASSWORD_SOCIAL_LOGIN', // Placeholder for required field
          facebookId,
          avatarUrl: avatarUrl || null,
          loginMethod: 'facebook',
          termsAccepted: true, // Assuming terms are accepted via Facebook flow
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
      'Facebook login successful',
      { user: userWithoutPassword, token }
    );
  } catch (error) {
    console.error('Error in Facebook login:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to login with Facebook',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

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
  try {
    const { appleId, email, fullName, avatarUrl } = req.body;

    if (!appleId || !email) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Apple ID and email are required'
      );
    }

    // Check if user already exists with this email
    let user = await prisma.user.findUnique({
      where: { email }
    });

    if (user) {
      // If user exists but doesn't have appleId, update it
      if (!user.appleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { appleId, loginMethod: 'apple' }
        });
      }
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email,
          fullName: fullName || 'Apple User',
          password: 'NO_PASSWORD_SOCIAL_LOGIN', // Placeholder for required field
          appleId,
          avatarUrl: avatarUrl || null,
          loginMethod: 'apple',
          termsAccepted: true, // Assuming terms are accepted via Apple flow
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
      'Apple login successful',
      { user: userWithoutPassword, token }
    );
  } catch (error) {
    console.error('Error in Apple login:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to login with Apple',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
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