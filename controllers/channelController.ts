import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '../node_modules/@prisma/client';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import { pusherService } from '../services/pusherService';
import discordService from '../services/discordService';

const prisma = new PrismaClient();

// Enums will be available after migration
enum ChannelType {
  text = 'text',
  voice = 'voice',
  video = 'video',
  announcement = 'announcement'
}

enum ChannelMemberRole {
  owner = 'owner',
  moderator = 'moderator',
  member = 'member'
}

// Response helpers
const successResponse = (message: string, data: any) => ({
  success: true,
  message,
  data
});

const errorResponse = (message: string) => ({
  success: false,
  message,
  data: null
});

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

// Create a new channel
export const createChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { name, description, emoji, type, category, isPrivate, communityId } = req.body;

    if (!name) {
      return res.status(400).json(errorResponse('Channel name is required'));
    }

    // Create channel
    const channel = await prisma.channel.create({
      data: {
        name,
        description,
        emoji,
        type: type || ChannelType.text,
        category,
        isPrivate: isPrivate || false,
        communityId,
        creatorId: userId,
      },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        community: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            messages: true,
          },
        },
      },
    });

    // Add creator as owner
    await prisma.channelMember.create({
      data: {
        channelId: channel.id,
        userId: userId,
        role: ChannelMemberRole.owner,
      },
    });

    // Trigger Pusher event
    if (communityId) {
      await pusherService.trigger(`community-${communityId}`, 'channel-created', {
        channel,
      });
    }

    return res.status(201).json(successResponse('Channel created successfully', channel));
  } catch (error) {
    console.error('Error creating channel:', error);
    next(error);
  }
};

// Get all channels (with optional filters)
export const getChannels = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { communityId, category, type, isPrivate } = req.query;

    const channels = await prisma.channel.findMany({
      where: {
        ...(communityId && { communityId: String(communityId) }),
        ...(category && { category: String(category) }),
        ...(type && { type: type as ChannelType }),
        ...(isPrivate !== undefined && { isPrivate: isPrivate === 'true' }),
      },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        community: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            messages: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return res.status(200).json(successResponse('Channels retrieved successfully', channels));
  } catch (error) {
    console.error('Error fetching channels:', error);
    next(error);
  }
};

// Get single channel by ID
export const getChannelById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;

    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        community: {
          select: {
            id: true,
            name: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarUrl: true,
              },
            },
          },
        },
        _count: {
          select: {
            messages: true,
          },
        },
      },
    });

    if (!channel) {
      return res.status(404).json(errorResponse('Channel not found'));
    }

    return res.status(200).json(successResponse('Channel retrieved successfully', channel));
  } catch (error) {
    console.error('Error fetching channel:', error);
    next(error);
  }
};

// Update channel
export const updateChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;
    const { name, description, emoji, type, category, isPrivate } = req.body;

    // Check if user is channel owner or moderator
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership || membership.role === ChannelMemberRole.member) {
      return res.status(403).json(errorResponse('You do not have permission to update this channel'));
    }

    const updatedChannel = await prisma.channel.update({
      where: { id: channelId },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(emoji !== undefined && { emoji }),
        ...(type && { type }),
        ...(category !== undefined && { category }),
        ...(isPrivate !== undefined && { isPrivate }),
      },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        community: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            members: true,
            messages: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'channel-updated', {
      channel: updatedChannel,
    });

    return res.status(200).json(successResponse('Channel updated successfully', updatedChannel));
  } catch (error) {
    console.error('Error updating channel:', error);
    next(error);
  }
};

// Delete channel
export const deleteChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;

    // Check if user is channel owner
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership || membership.role !== ChannelMemberRole.owner) {
      return res.status(403).json(errorResponse('Only channel owner can delete the channel'));
    }

    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
      select: { communityId: true },
    });

    await prisma.channel.delete({
      where: { id: channelId },
    });

    // Trigger Pusher event
    if (channel?.communityId) {
      await pusherService.trigger(`community-${channel.communityId}`, 'channel-deleted', {
        channelId,
      });
    }

    return res.status(200).json(successResponse('Channel deleted successfully', null));
  } catch (error) {
    console.error('Error deleting channel:', error);
    next(error);
  }
};

// Add member to channel
export const addChannelMember = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;
    const { userId: targetUserId, role } = req.body;

    if (!targetUserId) {
      return res.status(400).json(errorResponse('User ID is required'));
    }

    // Check if requester has permission (owner or moderator)
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership || membership.role === ChannelMemberRole.member) {
      return res.status(403).json(errorResponse('You do not have permission to add members'));
    }

    // Check if user is already a member
    const existingMember = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId: targetUserId,
        },
      },
    });

    if (existingMember) {
      return res.status(400).json(errorResponse('User is already a member of this channel'));
    }

    const newMember = await prisma.channelMember.create({
      data: {
        channelId,
        userId: targetUserId,
        role: role || ChannelMemberRole.member,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'member-added', {
      member: newMember,
    });

    return res.status(201).json(successResponse('Member added successfully', newMember));
  } catch (error) {
    console.error('Error adding channel member:', error);
    next(error);
  }
};

// Remove member from channel
export const removeChannelMember = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, memberId } = req.params;

    // Check if requester has permission (owner or moderator)
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership || membership.role === ChannelMemberRole.member) {
      return res.status(403).json(errorResponse('You do not have permission to remove members'));
    }

    // Cannot remove owner
    const targetMember = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId: memberId,
        },
      },
    });

    if (!targetMember) {
      return res.status(404).json(errorResponse('Member not found in this channel'));
    }

    if (targetMember.role === ChannelMemberRole.owner) {
      return res.status(403).json(errorResponse('Cannot remove channel owner'));
    }

    await prisma.channelMember.delete({
      where: {
        channelId_userId: {
          channelId,
          userId: memberId,
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'member-removed', {
      userId: memberId,
    });

    return res.status(200).json(successResponse('Member removed successfully', null));
  } catch (error) {
    console.error('Error removing channel member:', error);
    next(error);
  }
};

// Update member role
export const updateMemberRole = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, memberId } = req.params;
    const { role } = req.body;

    if (!role) {
      return res.status(400).json(errorResponse('Role is required'));
    }

    // Only owner can update roles
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership || membership.role !== ChannelMemberRole.owner) {
      return res.status(403).json(errorResponse('Only channel owner can update member roles'));
    }

    // Cannot change owner's role
    const targetMember = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId: memberId,
        },
      },
    });

    if (!targetMember) {
      return res.status(404).json(errorResponse('Member not found in this channel'));
    }

    if (targetMember.role === ChannelMemberRole.owner) {
      return res.status(403).json(errorResponse('Cannot change owner role'));
    }

    const updatedMember = await prisma.channelMember.update({
      where: {
        channelId_userId: {
          channelId,
          userId: memberId,
        },
      },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'member-role-updated', {
      member: updatedMember,
    });

    return res.status(200).json(successResponse('Member role updated successfully', updatedMember));
  } catch (error) {
    console.error('Error updating member role:', error);
    next(error);
  }
};

// Send message to channel
export const sendMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;
    const { content, attachments } = req.body;

    if (!content && !attachments) {
      return res.status(400).json(errorResponse('Message content or attachments are required'));
    }

    // Check if user is a member of the channel
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json(errorResponse('You are not a member of this channel'));
    }

    const message = await prisma.channelMessage.create({
      data: {
        channelId,
        authorId: userId,
        content: content || '',
        attachments: attachments || null,
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'message-sent', {
      message,
    });

    return res.status(201).json(successResponse('Message sent successfully', message));
  } catch (error) {
    console.error('Error sending message:', error);
    next(error);
  }
};

// Get messages from channel
export const getMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId } = req.params;
    const { page = '1', limit = '50' } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);

    // Check if user is a member of the channel
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json(errorResponse('You are not a member of this channel'));
    }

    const messages = await prisma.channelMessage.findMany({
      where: { channelId },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
    });

    const totalMessages = await prisma.channelMessage.count({
      where: { channelId },
    });

    return res.status(200).json(
      successResponse('Messages retrieved successfully', {
        messages: messages.reverse(), // Reverse to show oldest first
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalMessages,
          totalPages: Math.ceil(totalMessages / limitNum),
        },
      })
    );
  } catch (error) {
    console.error('Error fetching messages:', error);
    next(error);
  }
};

// Update message
export const updateMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, messageId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json(errorResponse('Message content is required'));
    }

    // Check if message exists and user is the author
    const message = await prisma.channelMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      return res.status(404).json(errorResponse('Message not found'));
    }

    if (message.authorId !== userId) {
      return res.status(403).json(errorResponse('You can only edit your own messages'));
    }

    if (message.channelId !== channelId) {
      return res.status(400).json(errorResponse('Message does not belong to this channel'));
    }

    const updatedMessage = await prisma.channelMessage.update({
      where: { id: messageId },
      data: {
        content,
        isEdited: true,
        editedAt: new Date(),
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'message-updated', {
      message: updatedMessage,
    });

    return res.status(200).json(successResponse('Message updated successfully', updatedMessage));
  } catch (error) {
    console.error('Error updating message:', error);
    next(error);
  }
};

// Delete message
export const deleteMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, messageId } = req.params;

    // Check if message exists
    const message = await prisma.channelMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      return res.status(404).json(errorResponse('Message not found'));
    }

    if (message.channelId !== channelId) {
      return res.status(400).json(errorResponse('Message does not belong to this channel'));
    }

    // Check if user is the author or has moderator/owner role
    if (message.authorId !== userId) {
      const membership = await prisma.channelMember.findUnique({
        where: {
          channelId_userId: {
            channelId,
            userId,
          },
        },
      });

      if (!membership || membership.role === ChannelMemberRole.member) {
        return res.status(403).json(errorResponse('You do not have permission to delete this message'));
      }
    }

    await prisma.channelMessage.delete({
      where: { id: messageId },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'message-deleted', {
      messageId,
    });

    return res.status(200).json(successResponse('Message deleted successfully', null));
  } catch (error) {
    console.error('Error deleting message:', error);
    next(error);
  }
};

// Add reaction to message
export const addReaction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json(errorResponse('Emoji is required'));
    }

    // Check if user is a member of the channel
    const membership = await prisma.channelMember.findUnique({
      where: {
        channelId_userId: {
          channelId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json(errorResponse('You are not a member of this channel'));
    }

    const message = await prisma.channelMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      return res.status(404).json(errorResponse('Message not found'));
    }

    if (message.channelId !== channelId) {
      return res.status(400).json(errorResponse('Message does not belong to this channel'));
    }

    // Update reactions
    let reactions = (message.reactions as any[]) || [];
    const existingReaction = reactions.find((r) => r.emoji === emoji);

    if (existingReaction) {
      if (!existingReaction.userIds.includes(userId)) {
        existingReaction.userIds.push(userId);
      }
    } else {
      reactions.push({
        emoji,
        userIds: [userId],
      });
    }

    const updatedMessage = await prisma.channelMessage.update({
      where: { id: messageId },
      data: { reactions },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'reaction-added', {
      messageId,
      emoji,
      userId,
    });

    return res.status(200).json(successResponse('Reaction added successfully', updatedMessage));
  } catch (error) {
    console.error('Error adding reaction:', error);
    next(error);
  }
};

// Remove reaction from message
export const removeReaction = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { channelId, messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json(errorResponse('Emoji is required'));
    }

    const message = await prisma.channelMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      return res.status(404).json(errorResponse('Message not found'));
    }

    if (message.channelId !== channelId) {
      return res.status(400).json(errorResponse('Message does not belong to this channel'));
    }

    // Update reactions
    let reactions = (message.reactions as any[]) || [];
    const existingReaction = reactions.find((r) => r.emoji === emoji);

    if (existingReaction) {
      existingReaction.userIds = existingReaction.userIds.filter((id: string) => id !== userId);
      if (existingReaction.userIds.length === 0) {
        reactions = reactions.filter((r) => r.emoji !== emoji);
      }
    }

    const updatedMessage = await prisma.channelMessage.update({
      where: { id: messageId },
      data: { reactions },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event
    await pusherService.trigger(`channel-${channelId}`, 'reaction-removed', {
      messageId,
      emoji,
      userId,
    });

    return res.status(200).json(successResponse('Reaction removed successfully', updatedMessage));
  } catch (error) {
    console.error('Error removing reaction:', error);
    next(error);
  }
};

// Create channel directly on Discord (WITH AUTHENTICATION - stores user info)
export const createDiscordChannel = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    const { 
      guildId, 
      name, 
      type, 
      topic, 
      categoryId, 
      isPrivate, 
      rateLimitPerUser, 
      bitrate, 
      userLimit,
      category,
      communityId,
      description,
      emoji,
      memberLevel,
      restrictToChannelOnly // If true, restricts channel so only this channel is visible
    } = req.body;

    // Use guildId from request body, or fall back to environment variable
    const targetGuildId = guildId || process.env.DISCORD_GUILD_ID;

    if (!targetGuildId) {
      return res.status(400).json(errorResponse('Discord Guild (Server) ID is required. Either provide it in the request body or set DISCORD_GUILD_ID in environment variables.'));
    }

    if (!name) {
      return res.status(400).json(errorResponse('Channel name is required'));
    }

    let discordChannel;

    // Create channel based on type
    switch (type) {
      case 'text':
      case '0':
        discordChannel = await discordService.createTextChannel(
          targetGuildId, 
          {
            name,
            topic,
            parentId: categoryId || undefined,
            nsfw: false,
            rateLimitPerUser: rateLimitPerUser || 0,
          },
          restrictToChannelOnly || false
        );
        break;

      case 'voice':
      case '2':
        discordChannel = await discordService.createVoiceChannel(targetGuildId, {
          name,
          parentId: categoryId || undefined,
          bitrate: bitrate || 64000,
          userLimit: userLimit || 0,
        });
        break;

        
      case 'announcement':
      case '5':
        discordChannel = await discordService.createAnnouncementChannel(targetGuildId, {
          name,
          topic,
          parentId: categoryId || undefined,
        });
        break;

      default:
        // Default to text channel
        discordChannel = await discordService.createTextChannel(
          targetGuildId, 
          {
            name,
            topic,
            parentId: categoryId || undefined,
            nsfw: false,
            rateLimitPerUser: rateLimitPerUser || 0,
          },
          restrictToChannelOnly || false
        );
    }

    // Store Discord channel in database linked to user
    const storedChannel = await prisma.discordChannel.create({
      data: {
        discordChannelId: discordChannel.id,
        discordGuildId: targetGuildId,
        name: name || discordChannel.name,
        type: type || 'text',
        topic: topic || null,
        categoryId: categoryId || null,
        category: category || null,
        communityId: communityId || null,
        description: description || null,
        emoji: emoji || null,
        isPrivate: isPrivate !== undefined ? isPrivate : false,
        memberLevel: memberLevel || null,
        userId: userId,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Trigger Pusher event for Discord channel creation
    const pusherChannel = pusherService.getDiscordChannelsChannel(userId, communityId || undefined);
    await pusherService.trigger(pusherChannel, 'discord-channel-created', {
      discordChannel,
      storedChannel: {
        id: storedChannel.id,
        discordChannelId: storedChannel.discordChannelId,
        discordGuildId: storedChannel.discordGuildId,
        name: storedChannel.name,
        type: storedChannel.type,
        categoryId: storedChannel.categoryId,
        category: storedChannel.category,
        communityId: storedChannel.communityId,
        description: storedChannel.description,
        emoji: storedChannel.emoji,
        isPrivate: storedChannel.isPrivate,
        memberLevel: storedChannel.memberLevel,
        userId: storedChannel.userId,
        user: storedChannel.user,
        createdAt: storedChannel.createdAt,
      },
    });

    return res.status(201).json(
      successResponse('Discord channel created successfully', {
        discordChannel,
        storedChannel: {
          id: storedChannel.id,
          discordChannelId: storedChannel.discordChannelId,
          discordGuildId: storedChannel.discordGuildId,
          name: storedChannel.name,
          type: storedChannel.type,
          categoryId: storedChannel.categoryId,
          category: storedChannel.category,
          communityId: storedChannel.communityId,
          description: storedChannel.description,
          emoji: storedChannel.emoji,
          isPrivate: storedChannel.isPrivate,
          memberLevel: storedChannel.memberLevel,
          userId: storedChannel.userId,
          user: storedChannel.user,
          createdAt: storedChannel.createdAt,
        },
        channelId: discordChannel.id,
        channelName: discordChannel.name,
        channelType: discordChannel.type,
        guildId: discordChannel.guild_id,
        isRestricted: (discordChannel as any).isRestricted || false,
        roleId: (discordChannel as any).roleId || null,
        roleName: (discordChannel as any).roleName || null,
        note: (discordChannel as any).isRestricted && (discordChannel as any).roleId
          ? `Channel is restricted. Users joining via invite will need role "${(discordChannel as any).roleName}" to access this channel.`
          : null
      })
    );
  } catch (error: any) {
    console.error('Error creating Discord channel:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to create Discord channel'));
  }
};

// Get all Discord channels (WITH AUTHENTICATION REQUIRED)
export const getAllDiscordChannels = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Use guildId from environment variable only
    const guildId = process.env.DISCORD_GUILD_ID;

    if (!guildId) {
      return res.status(400).json(errorResponse('Discord Guild (Server) ID is required. Please set DISCORD_GUILD_ID in environment variables.'));
    }

    const channels = await discordService.listChannels(guildId);

    return res.status(200).json(
      successResponse('Discord channels retrieved successfully', {
        channels,
        count: channels.length,
        guildId,
      })
    );
  } catch (error: any) {
    console.error('Error fetching Discord channels:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to fetch Discord channels'));
  }
};

// Get Discord channels created by authenticated user (WITH AUTHENTICATION REQUIRED)
export const getUserDiscordChannels = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json(errorResponse('Unauthorized'));
    }

    // Get all Discord channels created by this user
    const discordChannels = await prisma.discordChannel.findMany({
      where: {
        userId: userId,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return res.status(200).json(
      successResponse('User Discord channels retrieved successfully', {
        channels: discordChannels,
        count: discordChannels.length,
        userId: userId,
      })
    );
  } catch (error: any) {
    console.error('Error fetching user Discord channels:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to fetch user Discord channels'));
  }
};

// Create Discord channel invite link (WITH AUTHENTICATION REQUIRED)
export const createDiscordChannelInvite = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { channelId } = req.params;
    const { maxAge, maxUses, temporary, unique } = req.body;

    if (!channelId) {
      return res.status(400).json(errorResponse('Discord Channel ID is required'));
    }

    const invite = await discordService.createChannelInvite(channelId, {
      maxAge: maxAge ? parseInt(maxAge) : undefined,
      maxUses: maxUses ? parseInt(maxUses) : undefined,
      temporary: temporary !== undefined ? temporary : undefined,
      unique: unique !== undefined ? unique : undefined,
    });

    return res.status(201).json(
      successResponse('Discord channel invite created successfully', {
        invite,
        inviteLink: invite.url,
        inviteCode: invite.code,
      })
    );
  } catch (error: any) {
    console.error('Error creating Discord channel invite:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to create Discord channel invite'));
  }
};

// Get Discord channel messages (WITH AUTHENTICATION REQUIRED)
export const getDiscordChannelMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { channelId } = req.params;
    const { limit, before, after } = req.query;

    if (!channelId) {
      return res.status(400).json(errorResponse('Discord Channel ID is required'));
    }

    const messages = await discordService.getChannelMessages(
      channelId,
      limit ? parseInt(limit as string) : 50,
      before as string | undefined,
      after as string | undefined
    );

    return res.status(200).json(
      successResponse('Discord channel messages retrieved successfully', messages)
    );
  } catch (error: any) {
    console.error('Error fetching Discord channel messages:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to fetch Discord channel messages'));
  }
};

// Send message to Discord channel (WITH AUTHENTICATION REQUIRED)
export const sendDiscordChannelMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { channelId } = req.params;
    const { content, embeds, replyTo } = req.body;

    if (!channelId) {
      return res.status(400).json(errorResponse('Discord Channel ID is required'));
    }

    if (!content && !embeds) {
      return res.status(400).json(errorResponse('Message content or embeds are required'));
    }

    const message = await discordService.sendChannelMessage(channelId, content || '', {
      embeds,
      replyTo,
    });

    // Trigger Pusher event for Discord message sent
    const pusherChannel = pusherService.getDiscordChannelChannel(channelId);
    await pusherService.trigger(pusherChannel, 'discord-message-sent', {
      message,
      channelId,
    });

    return res.status(201).json(
      successResponse('Message sent to Discord channel successfully', {
        message,
      })
    );
  } catch (error: any) {
    console.error('Error sending Discord channel message:', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to send Discord channel message'));
  }
};

// Send message to Discord channel (WITHOUT AUTHENTICATION - Public)
// Note: This allows anyone to send messages. Consider adding rate limiting or channel-specific API keys
export const sendDiscordChannelMessagePublic = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { channelId } = req.params;
    const { content, embeds, replyTo, authorName } = req.body;

    if (!channelId) {
      return res.status(400).json(errorResponse('Discord Channel ID is required'));
    }

    if (!content && !embeds) {
      return res.status(400).json(errorResponse('Message content or embeds are required'));
    }

    // Use webhook to send message with custom author name
    // This allows the message to appear with the authorName instead of "hubpilot"
    // If webhook fails (missing permissions), fallback to regular bot message with authorName prefix
    let message;
    try {
      message = await discordService.sendChannelMessageViaWebhook(
        channelId,
        content || '',
        authorName || 'Guest',
        undefined, // Optional: can add avatar URL later
        {
          embeds,
        }
      );
    } catch (webhookError: any) {
      // Fallback: If webhook fails (usually due to missing permissions), use regular bot message
      // with authorName as prefix
      console.warn('Webhook failed, using fallback:', webhookError.message);
      const messageContent = authorName 
        ? `**[${authorName}]** ${content || ''}`
        : content || '';
      
      message = await discordService.sendChannelMessage(channelId, messageContent, {
        embeds,
        replyTo,
      });
      
      // Note in response that webhook wasn't used
      // Still trigger Pusher event
      const pusherChannel = pusherService.getDiscordChannelChannel(channelId);
      await pusherService.trigger(pusherChannel, 'discord-message-sent', {
        message,
        channelId,
        isAnonymous: true,
        authorName: authorName || 'Guest',
      });
      
      return res.status(201).json(
        successResponse('Message sent to Discord channel successfully (using fallback method)', {
          message,
          isAnonymous: true,
          authorName: authorName || 'Guest',
          note: 'Webhook unavailable. Message sent via bot with author name prefix. Grant "Manage Webhooks" permission to use custom usernames.',
          webhookError: webhookError.message
        })
      );
    }

    // Trigger Pusher event for Discord message sent
    const pusherChannel = pusherService.getDiscordChannelChannel(channelId);
    await pusherService.trigger(pusherChannel, 'discord-message-sent', {
      message,
      channelId,
      isAnonymous: true,
      authorName: authorName || 'Guest',
    });

    return res.status(201).json(
      successResponse('Message sent to Discord channel successfully', {
        message,
        isAnonymous: true,
        authorName: authorName || 'Guest',
      })
    );
  } catch (error: any) {
    console.error('Error sending Discord channel message (public):', error);
    return res.status(500).json(errorResponse(error.message || 'Failed to send Discord channel message'));
  }
};
