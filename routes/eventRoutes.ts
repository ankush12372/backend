import express from 'express';
import {
  createEvent,
  getCommunityEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  registerForEvent,
  unregisterFromEvent,
  getEventAttendees
} from '../controllers/eventController';
import { authenticateToken } from '../middleware/auth';
import multer from 'multer';

const router = express.Router();
const upload = multer();

// Event routes
router.post('/', authenticateToken, upload.fields([
  { name: "imageUrl", maxCount: 1 },
]), createEvent);
router.get('/community/:communityId', getCommunityEvents);
router.get('/:id', getEventById);
router.put('/:id', authenticateToken, updateEvent);
router.delete('/:id', authenticateToken, deleteEvent);

// Attendee routes
router.post('/:id/register', authenticateToken, registerForEvent);
router.post('/:id/unregister', authenticateToken, unregisterFromEvent);
router.get('/:id/attendees', getEventAttendees);

export default router;
