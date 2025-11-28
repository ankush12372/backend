import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import {
  createDiscordChannel,
  getAllDiscordChannels,
  getUserDiscordChannels,
  createDiscordChannelInvite,
  getDiscordChannelMessages,
  sendDiscordChannelMessage,
  sendDiscordChannelMessagePublic,
} from '../controllers/channelController';


const router = Router();

// Discord channel routes
router.get('/discord/list-channels', authenticateToken, getAllDiscordChannels); // Get all Discord channels from Discord server (WITH AUTH)
router.get('/discord/my-channels', authenticateToken, getUserDiscordChannels); // Get Discord channels created by authenticated user (WITH AUTH)
router.post('/discord/channels', authenticateToken, createDiscordChannel); // Create Discord channel (WITH AUTH - stores user info)
router.post('/discord/channels/:channelId/invite', authenticateToken, createDiscordChannelInvite); // Create Discord channel invite link (WITH AUTH)
router.get('/discord/channels/:channelId/messages', authenticateToken, getDiscordChannelMessages); // Get Discord channel messages (WITH AUTH)
router.post('/discord/channels/:channelId/send-messages', authenticateToken, sendDiscordChannelMessage); // Send message to Discord channel (WITH AUTH)
router.post('/discord/channels/:channelId/send-messages/public', sendDiscordChannelMessagePublic); // Send message to Discord channel (WITHOUT AUTH - Public)

export default router;


