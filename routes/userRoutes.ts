import express from 'express';
import { updateProfile } from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Update user profile (protected route)
router.patch('/profile', authenticateToken, updateProfile);

export default router;