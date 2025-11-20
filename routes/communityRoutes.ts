import express from 'express';
import {
  createCommunity,
  getCommunities,
  getCommunityById,
  getDefaultCommunity,
  updateCommunity,
  deleteCommunity,
  joinCommunity,
  leaveCommunity,
  getCommunityMembers,
  getMembersListing
} from '../controllers/communityController';
import { authenticateToken } from '../middleware/auth';
import multer from 'multer';
const router = express.Router();
const upload = multer();
// Public routes
router.get('/', authenticateToken,getCommunities);
router.get('/default', getDefaultCommunity);
router.get('/:id', getCommunityById);

// Protected routes
router.post('/', authenticateToken, upload.fields([
  { name: "thumbnail", maxCount: 1 },
  { name: "coverImage", maxCount: 1 },
]), createCommunity);
router.put('/:id', authenticateToken, updateCommunity);
router.delete('/:id', authenticateToken, deleteCommunity);
router.post('/:id/join', authenticateToken, joinCommunity);
router.post('/:id/leave', authenticateToken, leaveCommunity);
router.get('/:id/members', getCommunityMembers);
//of get member
router.get('/get/dropdown/members', authenticateToken, getMembersListing);

export default router;
