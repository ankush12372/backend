import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { createLesson, getLessonById, getLessons } from '../controllers/pilotControllers/lessonController';

const router = express.Router();

router.post('/', authenticateToken, createLesson);
router.get('/', authenticateToken, getLessons);
router.get('/:id', authenticateToken, getLessonById);
export default router;