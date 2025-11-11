import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';

// Create a pilot session offering (for pilots only)
export const createPilotSession = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    // Check if user is a pilot
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (user?.role !== 'pilot') {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only pilots can create session offerings'
      );
    }

    const { title, description, duration30Price, duration60Price, tags } = req.body;

    if (!title || !description) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Title and description are required'
      );
    }

    const session = await prisma.pilotSession.create({
      data: {
        pilotId: req.user.id,
        title,
        description,
        duration30Price: duration30Price ? parseFloat(duration30Price) : null,
        duration60Price: duration60Price ? parseFloat(duration60Price) : null,
        tags
      },
      include: {
        pilot: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            bioText: true,
            skills: true
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Session offering created successfully',
      session
    );
  } catch (error) {
    console.error('Error creating pilot session:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to create session offering',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get all available pilot sessions
export const getAllPilotSessions = async (req: Request, res: Response) => {
  try {
    const { page = '1', limit = '10', search } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { isActive: true };

    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } }
      ];
    }

    const [sessions, total] = await Promise.all([
      prisma.pilotSession.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          pilot: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              bioText: true,
              skills: true,
              location: true
            }
          },
          _count: {
            select: {
              bookings: true
            }
          }
        }
      }),
      prisma.pilotSession.count({ where })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Pilot sessions retrieved successfully',
      {
        sessions,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching pilot sessions:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch pilot sessions',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get single pilot session by ID
export const getPilotSessionById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const session = await prisma.pilotSession.findUnique({
      where: { id },
      include: {
        pilot: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            bioText: true,
            skills: true,
            interests: true,
            location: true
          }
        },
        _count: {
          select: {
            bookings: true
          }
        }
      }
    });

    if (!session) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Session not found'
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Session retrieved successfully',
      session
    );
  } catch (error) {
    console.error('Error fetching pilot session:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch pilot session',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get sessions by pilot ID
export const getSessionsByPilotId = async (req: Request, res: Response) => {
  try {
    const { pilotId } = req.params;

    const sessions = await prisma.pilotSession.findMany({
      where: {
        pilotId,
        isActive: true
      },
      orderBy: { createdAt: 'desc' },
      include: {
        pilot: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            bioText: true
          }
        },
        _count: {
          select: {
            bookings: true
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Sessions retrieved successfully',
      sessions
    );
  } catch (error) {
    console.error('Error fetching sessions by pilot:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch sessions',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Update pilot session
export const updatePilotSession = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;
    const { title, description, duration30Price, duration60Price, tags, isActive } = req.body;

    // Check if user owns this session
    const session = await prisma.pilotSession.findUnique({
      where: { id }
    });

    if (!session) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Session not found'
      );
    }

    if (session.pilotId !== req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'You can only update your own sessions'
      );
    }

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (duration30Price !== undefined) updateData.duration30Price = parseFloat(duration30Price);
    if (duration60Price !== undefined) updateData.duration60Price = parseFloat(duration60Price);
    if (tags !== undefined) updateData.tags = tags;
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedSession = await prisma.pilotSession.update({
      where: { id },
      data: updateData,
      include: {
        pilot: {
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
      'Session updated successfully',
      updatedSession
    );
  } catch (error) {
    console.error('Error updating pilot session:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update session',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Delete pilot session
export const deletePilotSession = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const session = await prisma.pilotSession.findUnique({
      where: { id }
    });

    if (!session) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Session not found'
      );
    }

    if (session.pilotId !== req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'You can only delete your own sessions'
      );
    }

    await prisma.pilotSession.delete({
      where: { id }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Session deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting pilot session:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete session',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Book a session
export const bookSession = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { sessionId, duration, scheduledDate, notes } = req.body;

    if (!sessionId || !duration || !scheduledDate) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Session ID, duration, and scheduled date are required'
      );
    }

    // Validate duration
    if (duration !== 30 && duration !== 60) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Duration must be either 30 or 60 minutes'
      );
    }

    // Check if session exists
    const session = await prisma.pilotSession.findUnique({
      where: { id: sessionId },
      include: {
        pilot: true
      }
    });

    if (!session) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Session not found'
      );
    }

    if (!session.isActive) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'This session is no longer available'
      );
    }

    // Check if user is trying to book their own session
    if (session.pilotId === req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'You cannot book your own session'
      );
    }

    // Determine price based on duration
    let price;
    if (duration === 30) {
      price = session.duration30Price;
    } else {
      price = session.duration60Price;
    }

    if (!price) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        `${duration}-minute sessions are not available for this pilot`
      );
    }

    const booking = await prisma.sessionBooking.create({
      data: {
        sessionId,
        userId: req.user.id,
        duration,
        price,
        scheduledDate: new Date(scheduledDate),
        status: 'pending',
        notes
      },
      include: {
        session: {
          include: {
            pilot: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarUrl: true
              }
            }
          }
        },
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

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Session booked successfully',
      booking
    );
  } catch (error) {
    console.error('Error booking session:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to book session',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get user's bookings
export const getUserBookings = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { status } = req.query;

    const where: any = { userId: req.user.id };
    if (status) {
      where.status = status;
    }

    const bookings = await prisma.sessionBooking.findMany({
      where,
      orderBy: { scheduledDate: 'desc' },
      include: {
        session: {
          include: {
            pilot: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                bioText: true
              }
            }
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Bookings retrieved successfully',
      bookings
    );
  } catch (error) {
    console.error('Error fetching user bookings:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch bookings',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get pilot's bookings (for pilots to see who booked their sessions)
export const getPilotBookings = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { status } = req.query;

    // Get all sessions for this pilot
    const pilotSessions = await prisma.pilotSession.findMany({
      where: { pilotId: req.user.id },
      select: { id: true }
    });

    const sessionIds = pilotSessions.map(s => s.id);

    const where: any = { sessionId: { in: sessionIds } };
    if (status) {
      where.status = status;
    }

    const bookings = await prisma.sessionBooking.findMany({
      where,
      orderBy: { scheduledDate: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            phone_number: true
          }
        },
        session: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Bookings retrieved successfully',
      bookings
    );
  } catch (error) {
    console.error('Error fetching pilot bookings:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch bookings',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Update booking status (for pilots to confirm/cancel)
export const updateBookingStatus = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;
    const { status, meetingUrl } = req.body;

    if (!status) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Status is required'
      );
    }

    const booking = await prisma.sessionBooking.findUnique({
      where: { id },
      include: {
        session: true
      }
    });

    if (!booking) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Booking not found'
      );
    }

    // Check if user is the pilot or the booking user
    const isPilot = booking.session.pilotId === req.user.id;
    const isBookingUser = booking.userId === req.user.id;

    if (!isPilot && !isBookingUser) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'You do not have permission to update this booking'
      );
    }

    const updateData: any = { status };
    if (meetingUrl) {
      updateData.meetingUrl = meetingUrl;
    }

    const updatedBooking = await prisma.sessionBooking.update({
      where: { id },
      data: updateData,
      include: {
        session: {
          include: {
            pilot: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true
              }
            }
          }
        },
        user: {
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
      'Booking updated successfully',
      updatedBooking
    );
  } catch (error) {
    console.error('Error updating booking:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update booking',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Cancel booking
export const cancelBooking = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const booking = await prisma.sessionBooking.findUnique({
      where: { id },
      include: {
        session: true
      }
    });

    if (!booking) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Booking not found'
      );
    }

    // Check if user is the booking user or the pilot
    const isBookingUser = booking.userId === req.user.id;
    const isPilot = booking.session.pilotId === req.user.id;

    if (!isBookingUser && !isPilot) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'You do not have permission to cancel this booking'
      );
    }

    const updatedBooking = await prisma.sessionBooking.update({
      where: { id },
      data: { status: 'cancelled' }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Booking cancelled successfully',
      updatedBooking
    );
  } catch (error) {
    console.error('Error cancelling booking:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to cancel booking',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};
