import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import {
  createChannel,
  getChannels,
  getChannelById,
  updateChannel,
  deleteChannel,
  addChannelMember,
  removeChannelMember,
  updateMemberRole,
  sendMessage,
  getMessages,
  updateMessage,
  deleteMessage,
  addReaction,
  removeReaction,
} from '../controllers/channelController';

const router = Router();

// Channel management routes
router.post('/', authenticateToken, createChannel);
router.get('/', authenticateToken, getChannels);
router.get('/:channelId', authenticateToken, getChannelById);
router.put('/:channelId', authenticateToken, updateChannel);
router.delete('/:channelId', authenticateToken, deleteChannel);

// Channel member management routes
router.post('/:channelId/members', authenticateToken, addChannelMember);
router.delete('/:channelId/members/:memberId', authenticateToken, removeChannelMember);
router.put('/:channelId/members/:memberId/role', authenticateToken, updateMemberRole);

// Message routes
router.post('/:channelId/messages', authenticateToken, sendMessage);
router.get('/:channelId/messages', authenticateToken, getMessages);
router.put('/:channelId/messages/:messageId', authenticateToken, updateMessage);
router.delete('/:channelId/messages/:messageId', authenticateToken, deleteMessage);

// Reaction routes
router.post('/:channelId/messages/:messageId/reactions', authenticateToken, addReaction);
router.delete('/:channelId/messages/:messageId/reactions', authenticateToken, removeReaction);

export default router;
