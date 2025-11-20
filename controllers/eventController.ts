import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import ZoomService from "../services/ZoomService";
// Create an event
export const createEvent = async (req: Request, res: Response) => {
  try {

    if (!req.user?.id) {
      return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authenticated");
    }

    const {
      title,
      description,
      communityId,
      eventDate,
      startTime,
      endTime,
      location,
      planType,
      imageUrl,
      price
    } = req.body;

    if (!title || !description || !communityId || !eventDate || !startTime || !endTime) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Title, description, community ID, event date, start time, and end time are required"
      );
    }

    const membership = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId,
          userId: req.user.id
        }
      }
    });

    if (!membership) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        "Only community members can create events"
      );
    }
    const event = await prisma.event.create({
      data: {
        title,
        description,
        communityId,
        organizerId: req.user.id,
        eventDate: new Date(eventDate),
        startTime,
        endTime,
        location,
        planType,
        imageUrl,
        price,
        isOnline: true
      },
      include: {
        organizer: {
          select: { id: true, fullName: true, avatarUrl: true, role: true }
        },
        community: {
          select: { id: true, name: true }
        }
      }
    });

    const startDateTime = new Date(`${eventDate}T${startTime}`);
    const endDateTime = new Date(`${eventDate}T${endTime}`);
    const durationMinutes = Math.ceil((endDateTime.getTime() - startDateTime.getTime()) / 60000);

    const zoomMeeting = await ZoomService.createMeeting(
      title,
      startDateTime.toISOString(),
      durationMinutes
    );

    await prisma.zoomMeeting.create({
      data: {
        eventId: event.id,
        meetingId: zoomMeeting.id.toString(),
        joinUrl: zoomMeeting.join_url,
        startUrl: zoomMeeting.start_url,
        password: zoomMeeting.password
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      "Event and Zoom meeting created successfully",
      {
        event
      }
    );

  } catch (error: any) {
    console.error("Error creating event:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER,
      "Unable to create event",
      null,
      error instanceof Error ? error.message : "Unknown error"
    );
  }
};
// Get events for a community
export const getCommunityEvents = async (req: Request, res: Response) => {
  try {
    const { communityId } = req.params;
    const { page = '1', limit = '10', upcoming, categoryId } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { communityId };

    // Filter for upcoming events only
    if (upcoming === 'true') {
      where.eventDate = {
        gte: new Date()
      };
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }
    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { eventDate: 'asc' },
        include: {
          organizer: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true
            }
          },
          zoomMeeting: {
            select: { id: true, meetingId: true, joinUrl: true }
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

// Get single event by ID
export const getEventById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        organizer: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            bioText: true
          }
        },
        community: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            attendees: true
          }
        }
      }
    });

    if (!event) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Event not found'
      );
    }

    // Check if current user is attending
    let isAttending = false;
    let attendeeStatus = null;
    if (req.user?.id) {
      const attendee = await prisma.eventAttendee.findUnique({
        where: {
          eventId_userId: {
            eventId: id,
            userId: req.user.id
          }
        }
      });
      isAttending = !!attendee;
      attendeeStatus = attendee?.status || null;
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Event retrieved successfully',
      {
        ...event,
        isAttending,
        attendeeStatus
      }
    );
  } catch (error) {
    console.error('Error fetching event:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch event',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Update event
export const updateEvent = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;
    const {
      title,
      description,
      eventDate,
      startTime,
      endTime,
      location,
      meetingUrl,
      planType,
      imageUrl,
      isOnline
    } = req.body;

    // Check if user is the organizer
    const event = await prisma.event.findUnique({
      where: { id }
    });

    if (!event) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Event not found'
      );
    }

    if (event.organizerId !== req.user.id) {
      // Check if user is a community admin
      const membership = await prisma.communityMember.findUnique({
        where: {
          communityId_userId: {
            communityId: event.communityId,
            userId: req.user.id
          }
        }
      });

      if (!membership || membership.role !== 'admin') {
        return sendResponse(
          res,
          HTTP_STATUS.FORBIDDEN,
          'Only the event organizer or community admin can update the event'
        );
      }
    }

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (eventDate) updateData.eventDate = new Date(eventDate);
    if (startTime) updateData.startTime = startTime;
    if (endTime) updateData.endTime = endTime;
    if (location !== undefined) updateData.location = location;
    if (meetingUrl !== undefined) updateData.meetingUrl = meetingUrl;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
    if (isOnline !== undefined) updateData.isOnline = isOnline;
    if (planType) updateData.planType = planType;
    const updatedEvent = await prisma.event.update({
      where: { id },
      data: updateData,
      include: {
        organizer: {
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
      'Event updated successfully',
      updatedEvent
    );
  } catch (error) {
    console.error('Error updating event:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update event',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Delete event
export const deleteEvent = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const event = await prisma.event.findUnique({
      where: { id }
    });

    if (!event) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Event not found'
      );
    }

    if (event.organizerId !== req.user.id) {
      // Check if user is a community admin
      const membership = await prisma.communityMember.findUnique({
        where: {
          communityId_userId: {
            communityId: event.communityId,
            userId: req.user.id
          }
        }
      });

      if (!membership || membership.role !== 'admin') {
        return sendResponse(
          res,
          HTTP_STATUS.FORBIDDEN,
          'Only the event organizer or community admin can delete the event'
        );
      }
    }

    await prisma.event.delete({
      where: { id }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Event deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting event:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete event',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Register for an event
export const registerForEvent = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    // Check if event exists
    const event = await prisma.event.findUnique({
      where: { id }
    });

    if (!event) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Event not found'
      );
    }

    // Check if already registered
    const existingAttendee = await prisma.eventAttendee.findUnique({
      where: {
        eventId_userId: {
          eventId: id,
          userId: req.user.id
        }
      }
    });

    if (existingAttendee) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Already registered for this event'
      );
    }

    const attendee = await prisma.eventAttendee.create({
      data: {
        eventId: id,
        userId: req.user.id,
        status: 'registered'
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

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Successfully registered for the event',
      attendee
    );
  } catch (error) {
    console.error('Error registering for event:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to register for event',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Unregister from an event
export const unregisterFromEvent = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const attendee = await prisma.eventAttendee.findUnique({
      where: {
        eventId_userId: {
          eventId: id,
          userId: req.user.id
        }
      }
    });

    if (!attendee) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Not registered for this event'
      );
    }

    await prisma.eventAttendee.delete({
      where: {
        eventId_userId: {
          eventId: id,
          userId: req.user.id
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Successfully unregistered from the event'
    );
  } catch (error) {
    console.error('Error unregistering from event:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to unregister from event',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get event attendees
export const getEventAttendees = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const [attendees, total] = await Promise.all([
      prisma.eventAttendee.findMany({
        where: { eventId: id },
        skip,
        take: limitNum,
        orderBy: { registeredAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true
            }
          }
        }
      }),
      prisma.eventAttendee.count({ where: { eventId: id } })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Event attendees retrieved successfully',
      {
        attendees,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching event attendees:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch event attendees',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

