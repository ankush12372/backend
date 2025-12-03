import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import ZoomService from "../services/ZoomService";
import S3Service from '../services/S3Service';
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
      price,
      categoryId
    } = req.body;

    if (!title || !description || !communityId || !eventDate || !startTime || !endTime) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Title, description, community ID, event date, start time, and end time are required"
      );
    }


    // Validate date format (YYYY-MM-DD)
    const dateFormatRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateFormatRegex.test(eventDate)) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Event date must be in YYYY-MM-DD format"
      );
    }

    // Validate time format (should be HH:MM or HH:MM:SS)
    const timeFormatRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
    if (!timeFormatRegex.test(startTime)) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Start time must be in HH:MM or HH:MM:SS format (24-hour format)"
      );
    }
    if (!timeFormatRegex.test(endTime)) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "End time must be in HH:MM or HH:MM:SS format (24-hour format)"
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

    // Validate that community exists
    const community = await prisma.community.findUnique({
      where: { id: communityId }
    });
    if (!community) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        "Community not found"
      );
    }

    // Validate categoryId if provided
    if (categoryId) {
      const category = await prisma.communityCategory.findFirst({
        where: {
          id: categoryId,
          communityId: communityId
        }
      });
      if (!category) {
        return sendResponse(
          res,
          HTTP_STATUS.BAD_REQUEST,
          "Category not found or does not belong to this community"
        );
      }
    }

    // Ensure user is still authenticated (TypeScript guard)
    if (!req.user?.id) {
      return sendResponse(res, HTTP_STATUS.UNAUTHORIZED, "User not authenticated");
    }

    const userId = req.user.id; // Store for use in transaction

    // Calculate date times for validation and Zoom meeting
    const startDateTime = new Date(`${eventDate}T${startTime}`);
    let endDateTime = new Date(`${eventDate}T${endTime}`);
    
    // If endTime appears to be earlier than startTime (e.g., startTime="10:03", endTime="00:03"),
    // assume the event spans past midnight and add one day to endDateTime
    if (endDateTime <= startDateTime) {
      endDateTime = new Date(endDateTime);
      endDateTime.setDate(endDateTime.getDate() + 1);
    }
    
    // Validate that start time is in the future
    if (startDateTime <= new Date()) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Event start time must be in the future"
      );
    }
    
    
    const durationMinutes = Math.ceil((endDateTime.getTime() - startDateTime.getTime()) / 60000);

    // Validate duration
    if (durationMinutes <= 0) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "End time must be after start time"
      );
    }

    // Zoom API requires duration to be between 1 and 2400 minutes (40 hours)
    if (durationMinutes > 2400) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Event duration cannot exceed 40 hours"
      );
    }
    
    // Minimum duration should be at least 1 minute
    if (durationMinutes < 1) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        "Event duration must be at least 1 minute"
      );
    }

    let imageUrlFinal = imageUrl;
    // If an image file was uploaded, use its URL
    if (req.files && (req.files as any)['imageUrl'] && (req.files as any)['imageUrl'][0]) {
      const fileUrl = await S3Service.uploadFile((req.files as any)['imageUrl'][0], "events");
      imageUrlFinal = fileUrl;
    }

    

    // Create event first
    const event = await prisma.event.create({
      data: {
        title,
        description,
        communityId,
        organizerId: userId,
        eventDate: new Date(eventDate),
        startTime,
        endTime,
        location: location || null,
        planType,
        imageUrl: imageUrlFinal || null,
        price,
        isOnline: false,
        categoryId: categoryId || null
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

    // Create Zoom meeting (outside transaction to avoid timeout)
    // try {
    //   const zoomMeeting = await ZoomService.createMeeting(
    //     title,
    //     startDateTime.toISOString(),
    //     durationMinutes
    //   );

    //   // Create Zoom meeting record
    //   await prisma.zoomMeeting.create({
    //     data: {
    //       eventId: event.id,
    //       meetingId: zoomMeeting.id.toString(),
    //       joinUrl: zoomMeeting.join_url,
    //       startUrl: zoomMeeting.start_url,
    //       password: zoomMeeting.password
    //     }
    //   });
    // } catch (zoomError: any) {
    //   // If Zoom fails, delete the event to maintain consistency
    //   await prisma.event.delete({
    //     where: { id: event.id }
    //   });

    //   // Check if it's a Zoom API error
    //   if (zoomError.response?.data) {
    //     const zoomApiError = zoomError.response.data;
    //     return sendResponse(
    //       res,
    //       HTTP_STATUS.BAD_REQUEST,
    //       `Zoom API Error: ${zoomApiError.message || 'Failed to create Zoom meeting'}`,
    //       null,
    //       zoomApiError.errors ? JSON.stringify(zoomApiError.errors) : zoomError.message
    //     );
    //   }

    //   throw zoomError; // Re-throw to be caught by outer catch
    // }

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      "Event created successfully",
      {
        event
      }
    );

  } catch (error: any) {
    console.error("Error creating event:", error);
    
    // Check if it's a validation error from transaction
    if (error.message && (
      error.message.includes("must be in the future") ||
      error.message.includes("must be after start time") ||
      error.message.includes("cannot exceed") ||
      error.message.includes("must be at least")
    )) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        error.message,
        null,
        error.message
      );
    }
    
    // Check if it's a Zoom API error
    if (error.response?.data) {
      const zoomError = error.response.data;
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        `Zoom API Error: ${zoomError.message || 'Failed to create Zoom meeting'}`,
        null,
        zoomError.errors ? JSON.stringify(zoomError.errors) : error.message
      );
    }
    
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
    
    // Filter by categoryId if provided
    if (categoryId) {
      const categoryIdValue = Array.isArray(categoryId) ? categoryId[0] : categoryId;
      if (typeof categoryIdValue === 'string' && categoryIdValue.trim() !== '') {
        where.categoryId = categoryIdValue;
      }
    }
    
    console.log('Filtering events with where clause:', JSON.stringify(where, null, 2));
    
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

