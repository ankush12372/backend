import express from 'express';
import {
  getAllCommunities,
  getAllUsers,
  getAllPosts,
  getAllEvents
} from '../controllers/adminController';
import { authenticateAdmin } from '../middleware/adminAuth';

const router = express.Router();

// All routes require admin authentication
router.get('/communities', authenticateAdmin, getAllCommunities);
router.get('/users', authenticateAdmin, getAllUsers);
router.get('/posts', authenticateAdmin, getAllPosts);
router.get('/events', authenticateAdmin, getAllEvents);

export default router;
