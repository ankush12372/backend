import express from 'express';
import {
  createPilotSession,
  getAllPilotSessions,
  getPilotSessionById,
  getSessionsByPilotId,
  updatePilotSession,
  deletePilotSession,
  bookSession,
  getUserBookings,
  getPilotBookings,
  updateBookingStatus,
  cancelBooking
} from '../controllers/sessionController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Session routes
router.post('/', authenticateToken, createPilotSession);
router.get('/', getAllPilotSessions);
router.get('/:id', getPilotSessionById);
router.get('/pilot/:pilotId', getSessionsByPilotId);
router.put('/:id', authenticateToken, updatePilotSession);
router.delete('/:id', authenticateToken, deletePilotSession);

// Booking routes
router.post('/book', authenticateToken, bookSession);
router.get('/bookings/user', authenticateToken, getUserBookings);
router.get('/bookings/pilot', authenticateToken, getPilotBookings);
router.put('/bookings/:id', authenticateToken, updateBookingStatus);
router.post('/bookings/:id/cancel', authenticateToken, cancelBooking);

export default router;
