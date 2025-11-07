import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { create } from '../controllers/pilotControllers/CommunityController';
import multer from 'multer';



const upload = multer();
const router = express.Router();
router.use(authenticateToken);
//for community
router.post('/community/create', upload.none(), create);
export default router;