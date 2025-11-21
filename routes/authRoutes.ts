import express from 'express';
import {
  signup,
  login,
  sendOtp,
  verifyOtp,
  resendOtp,
  googleLogin,
  facebookLogin,
  instagramLogin,
  appleLogin,
  refreshToken,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  me,
  changePassword
} from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { userExist } from '../controllers/userController';
import multer from 'multer';
import { createUploadUrl } from '../controllers/fileUploadController';
const upload = multer();
const router = express.Router();

// Email OTP verification flow
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);

// User authentication
router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticateToken, me);
router.post('/exist/account', userExist);
// Refresh token route
router.post('/refresh-token', refreshToken);
//chnage password
router.patch('/change-password', authenticateToken, changePassword);


// Password reset flow
router.post('/forgot-password', forgotPassword);
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);

// Social login routes
router.post('/google/login', googleLogin);
router.post('/facebook/login', facebookLogin);
router.post('/instagram', instagramLogin);
router.post('/apple/login', appleLogin);
//for file upload
router.post('/upload/file', authenticateToken, upload.fields([
  { name: "bannerUrl", maxCount: 1 },
  { name: "avatarUrl", maxCount: 1 }
]), createUploadUrl);
export default router;