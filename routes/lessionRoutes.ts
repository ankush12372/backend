import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { createLesson, deleteLesson, getLessonById, getLessons } from '../controllers/pilotControllers/lessonController';
import { createUploadUrl } from '../controllers/fileUploadController';
import multer from 'multer';
const router = express.Router();
const upload = multer();
router.post('/', authenticateToken, createLesson);
router.get('/', authenticateToken, getLessons);
router.get('/:id', authenticateToken, getLessonById);
//for file upload
router.post('/upload/file', authenticateToken, upload.fields([
    { name: "file", maxCount: 1 },
]), createUploadUrl);
router.delete('/delete/:id', authenticateToken, deleteLesson);
export default router;