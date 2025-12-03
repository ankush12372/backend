import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';

// Get all communities with pagination and search
export const getAllCommunities = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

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
        orderBy: { createdAt: 'desc' },
        include: {
          creator: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
              role: true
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

// Get all users with pagination and search
export const getAllUsers = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (search) {
      where.OR = [
        { fullName: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          role: true,
          loginMethod: true,
          bioText: true,
          interests: true,
          skills: true,
          bioCompleted: true,
          termsAccepted: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              posts: true,
              comments: true,
              postLikes: true,
              communityMemberships: true
            }
          }
        }
      }),
      prisma.user.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Users retrieved successfully',
      {
        users,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching users:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch users',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};


// Get all users with pagination and search
export const getAllUsersForPilot = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (search) {
      where.OR = [
        { fullName: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          avatarUrl: true
        }
      }),
      prisma.user.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Users retrieved successfully',
      {
        users,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching users:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch users',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};


// Get all posts with pagination and search
export const getAllPosts = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (search) {
      where.content = { contains: search as string, mode: 'insensitive' };
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
              role: true
            }
          },
          community: {
            select: {
              id: true,
              name: true,
              thumbnailUrl: true
            }
          },
          category: {
            select: {
              id: true,
              name: true,
              slug: true
            }
          },
          _count: {
            select: {
              comments: true,
              likes: true,
              savedBy: true,
              shares: true
            }
          }
        }
      }),
      prisma.post.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Posts retrieved successfully',
      {
        posts,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching posts:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch posts',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get all events with pagination and search
export const getAllEvents = async (req: Request, res: Response) => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          organizer: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
              role: true
            }
          },
          community: {
            select: {
              id: true,
              name: true,
              thumbnailUrl: true
            }
          },
          _count: {
            select: {
              attendees: true
            }
          }
        }
      }),
      prisma.event.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Events retrieved successfully',
      {
        events,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching events:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch events',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};
