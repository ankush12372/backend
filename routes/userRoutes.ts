import express from 'express';
import { updateProfile, getInterests } from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Get all available interests (public route)
router.get('/fetch-interests', getInterests);

// Update user profile (protected route)
router.patch('/profile', authenticateToken, updateProfile);

export default router;