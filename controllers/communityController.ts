import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import S3Service from "../services/S3Service";

// Get default admin community with navigation structure
export const getDefaultCommunity = async (req: Request, res: Response) => {
  try {
    const defaultCommunity = await prisma.community.findFirst({
      where: { isDefaultCommunity: true },
      select: {
        id: true,
        name: true,
        description: true,
        thumbnailUrl: true,
        coverImageUrl: true,
        isDefaultCommunity: true,
        memberCount: true,
        createdAt: true,
        creator: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true
          }
        },
        categories: {
          where: { isActive: true },
          orderBy: { order: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            icon: true,
            order: true
          }
        },
        _count: {
          select: {
            members: true,
            posts: true
          }
        }
      }
    });

    if (!defaultCommunity) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Default community not found'
      );
    }

    // Static navigation structure for admin community
    const navigation = {
      subCategories: [
        { name: 'discussions', label: 'Discussions' },
        { name: 'lessons', label: 'Lessons' },
        { name: 'calendar', label: 'Calendar' },
        { name: 'members', label: 'Members' },
        { name: 'leaderboard', label: 'Leaderboard' },
        // { name: 'events', label: 'Events' },
        { name: 'rewards', label: 'Rewards' }
      ],
      postTypes: [
        { name: 'all', label: 'All' },
        { name: 'channel', label: 'Channels' },
        { name: 'poll', label: 'Polls' },
        { name: 'event', label: 'Event' },
        { name: 'podcast', label: 'Podcast' },
        { name: 'session', label: '1-1 Session' },
        { name: 'webinar', label: 'Webinar' }
      ]
    };

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Default community retrieved successfully',
      {
        ...defaultCommunity,
        navigation
      }
    );
  } catch (error) {
    console.error('Error fetching default community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch default community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Create a new community
export const createCommunity = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authenticated");
    }

    const { name, description, isPublic, userId } = req.body;

    if (!name || !description) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Name and description are required");
    }

    // Parse userId to array
    let memberIds: string[] = [];
    try {
      if (typeof userId === "string") {
        memberIds = JSON.parse(userId);
      } else if (Array.isArray(userId)) {
        memberIds = userId;
      }
    } catch (error) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, "Invalid userId format. Must be an array.");
    }

    let thumbnailUrl: string | undefined;
    let coverImageUrl: string | undefined;

    if (req.files && typeof req.files === "object") {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };

      if (files.thumbnail?.[0]) {
        thumbnailUrl = await S3Service.uploadFile(files.thumbnail[0], "community/thumbnails");
      }

      if (files.coverImage?.[0]) {
        coverImageUrl = await S3Service.uploadFile(files.coverImage[0], "community/covers");
      }
    }

    // Create community
    const community = await prisma.community.create({
      data: {
        name,
        description,
        thumbnailUrl,
        coverImageUrl,
        isPublic: isPublic !== undefined ? isPublic : true,
        creatorId: req.user.id,
        memberCount: memberIds.length + 1,
      },
      select: {
        id: true,
        name: true,
        description: true,
        thumbnailUrl: true,
        coverImageUrl: true,
        isPublic: true,
        isDefaultCommunity: true,
        memberCount: true,
        createdAt: true,
        creator: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true,
          },
        },
      },
    });

    await prisma.communityMember.create({
      data: {
        communityId: community.id,
        userId: req.user.id,
        role: "member",
      },
    });

    // Fetch users from userId 
    if (memberIds.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: memberIds } },
        select: { id: true }
      });

      if (users.length > 0) {
        const membersToCreate = users.map((user) => ({
          communityId: community.id,
          userId: user.id,
          role: "member",
        }));

        await prisma.communityMember.createMany({
          data: membersToCreate as any,
          skipDuplicates: true,
        });
      }
    }

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      "Community created successfully",
      community
    );

  } catch (error: any) {
    console.error("Error creating community:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Unable to create community",
      null,
      error instanceof Error ? error.message : "Unknown error"
    );
  }
};


// Get all communities (with optional search filter)
export const getCommunities = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const where: any = {
      OR: [
        { creatorId: req.user.id },
        { isDefaultCommunity: true }
      ]
    };

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [communities, total] = await Promise.all([
      prisma.community.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [ { isDefaultCommunity: 'desc' },{ createdAt: 'desc' }],
        include: {
          creator: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true
            }
          },
          _count: {
            select: {
              members: true,
              posts: true
            }
          }
        }
      }),
      prisma.community.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Communities retrieved successfully',
      {
        communities,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching communities:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch communities',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get single community by ID
export const getCommunityById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const community = await prisma.community.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        thumbnailUrl: true,
        coverImageUrl: true,
        isDefaultCommunity: true,
        isPublic: true,
        memberCount: true,
        createdAt: true,
        creator: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            role: true,
            bioText: true
          }
        },
        categories: {
          where: { isActive: true },
          orderBy: { order: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            icon: true,
            order: true
          }
        },
        _count: {
          select: {
            members: true,
            posts: true,
            events: true
          }
        }
      }
    });

    if (!community) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Community not found'
      );
    }

    // Check if current user is a member
    let userMembership = null;
    if (req.user?.id) {
      userMembership = await prisma.communityMember.findUnique({
        where: {
          communityId_userId: {
            communityId: id,
            userId: req.user.id
          }
        }
      });
    }

    // Navigation structure based on community type
    const navigation = community.isDefaultCommunity
      ? {
        // Admin community has categories at top level
        subCategories: [
          { name: 'discussions', label: 'Discussions' },
          { name: 'lessons', label: 'Lessons' },
          { name: 'calendar', label: 'Calendar' },
          { name: 'members', label: 'Members' },
          { name: 'leaderboard', label: 'Leaderboard' },
          { name: 'events', label: 'Events' },
          { name: 'rewards', label: 'Rewards' }
        ],
        postTypes: [
          { name: 'all', label: 'All' },
          { name: 'channel', label: 'Channels' },
          { name: 'poll', label: 'Polls' },
          { name: 'event', label: 'Event' },
          { name: 'podcast', label: 'Podcast' },
          { name: 'session', label: '1-1 Session' },
          { name: 'webinar', label: 'Webinar' }
        ]
      }
      : {
        // User-created community structure
        subCategories: [
          { name: 'discussions', label: 'Discussions' },
          { name: 'lessons', label: 'Lessons' },
          { name: 'calendar', label: 'Calendar' },
          { name: 'members', label: 'Members' },
          { name: 'leaderboard', label: 'Leaderboard' },
          { name: 'events', label: 'Events' },
          { name: 'rewards', label: 'Rewards' }
        ],
        postTypes: [
          { name: 'all', label: 'All' },
          { name: 'channel', label: 'Channels' },
          { name: 'poll', label: 'Polls' },
          { name: 'event', label: 'Event' },
          { name: 'podcast', label: 'Podcast' },
          { name: 'video', label: 'Video' },
          { name: 'webinar', label: 'Webinar' }
        ]
      };

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Community retrieved successfully',
      {
        ...community,
        userMembership,
        navigation
      }
    );
  } catch (error) {
    console.error('Error fetching community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Update community
export const updateCommunity = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;
    const { name, description, thumbnailUrl, coverImageUrl, isPublic } = req.body;

    // Check if user is admin of the community
    const membership = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId: id,
          userId: req.user.id
        }
      }
    });

    if (!membership || membership.role !== 'admin') {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only community admins can update the community'
      );
    }

    const updateData: any = {};
    if (name) updateData.name = name;
    if (description) updateData.description = description;
    if (thumbnailUrl !== undefined) updateData.thumbnailUrl = thumbnailUrl;
    if (coverImageUrl !== undefined) updateData.coverImageUrl = coverImageUrl;
    if (isPublic !== undefined) updateData.isPublic = isPublic;

    const community = await prisma.community.update({
      where: { id },
      data: updateData,
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Community updated successfully',
      community
    );
  } catch (error) {
    console.error('Error updating community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Delete community
export const deleteCommunity = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    // Check if user is the creator or admin
    const community = await prisma.community.findUnique({
      where: { id }
    });

    if (!community) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Community not found'
      );
    }

    if (community.creatorId !== req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only the community creator can delete the community'
      );
    }

    await prisma.community.delete({
      where: { id }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Community deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Join a community
export const joinCommunity = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    // Check if community exists
    const community = await prisma.community.findUnique({
      where: { id }
    });

    if (!community) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Community not found'
      );
    }

    // Check if already a member
    const existingMember = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId: id,
          userId: req.user.id
        }
      }
    });

    if (existingMember) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Already a member of this community'
      );
    }

    // Add user as member
    const member = await prisma.communityMember.create({
      data: {
        communityId: id,
        userId: req.user.id,
        role: 'member'
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true
          }
        }
      }
    });

    // Increment member count
    await prisma.community.update({
      where: { id },
      data: {
        memberCount: {
          increment: 1
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Successfully joined the community',
      member
    );
  } catch (error) {
    console.error('Error joining community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to join community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Leave a community
export const leaveCommunity = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    // Check if user is a member
    const member = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId: id,
          userId: req.user.id
        }
      }
    });

    if (!member) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Not a member of this community'
      );
    }

    // Check if user is the creator
    const community = await prisma.community.findUnique({
      where: { id }
    });

    if (community?.creatorId === req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Community creator cannot leave. Please delete the community or transfer ownership first.'
      );
    }

    // Remove member
    await prisma.communityMember.delete({
      where: {
        communityId_userId: {
          communityId: id,
          userId: req.user.id
        }
      }
    });

    // Decrement member count
    await prisma.community.update({
      where: { id },
      data: {
        memberCount: {
          decrement: 1
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Successfully left the community'
    );
  } catch (error) {
    console.error('Error leaving community:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to leave community',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get community members
export const getCommunityMembers = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const [members, total] = await Promise.all([
      prisma.communityMember.findMany({
        where: { communityId: id },
        skip,
        take: limitNum,
        orderBy: { joinedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
              role: true,
              bioText: true
            }
          }
        }
      }),
      prisma.communityMember.count({ where: { communityId: id } })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Community members retrieved successfully',
      {
        members,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching community members:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch community members',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};
//for listing of members 

// for listing of members 
export const getMembersListing = async (req: Request, res: Response) => {
  try {
    const { page = "1", limit = "20" } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    // Fetch paginated members
    const members = await prisma.user.findMany({
      where: { role: "member" },
      skip,
      take: limitNum,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
      }
    });

    // Count total members
    const total = await prisma.user.count({
      where: { role: "member" }

    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      "Members retrieved successfully",
      {
        members,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );

  } catch (error) {
    console.error("Error fetching members:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Failed to retrieve members",
      null
    );
  }
};
