import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '../prisma/generated/prisma';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import { pusherService } from '../services/pusherService';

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
