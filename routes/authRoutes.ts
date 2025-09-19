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
  refreshToken
} from '../controllers/authController';

const router = express.Router();

// Email OTP verification flow
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);

// User authentication
router.post('/signup', signup);
router.post('/login', login);

// Refresh token route
router.post('/refresh-token', refreshToken);

// Social login routes
router.post('/google', googleLogin);
router.post('/facebook', facebookLogin);
router.post('/instagram', instagramLogin);
router.post('/apple', appleLogin);

export default router;