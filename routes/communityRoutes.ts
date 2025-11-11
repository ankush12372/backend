import express from 'express';
import {
  createCommunity,
  getCommunities,
  getCommunityById,
  updateCommunity,
  deleteCommunity,
  joinCommunity,
  leaveCommunity,
  getCommunityMembers
} from '../controllers/communityController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Public routes
router.get('/', getCommunities);
router.get('/:id', getCommunityById);

// Protected routes
router.post('/', authenticateToken, createCommunity);
router.put('/:id', authenticateToken, updateCommunity);
router.delete('/:id', authenticateToken, deleteCommunity);
router.post('/:id/join', authenticateToken, joinCommunity);
router.post('/:id/leave', authenticateToken, leaveCommunity);
router.get('/:id/members', getCommunityMembers);

export default router;
