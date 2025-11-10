import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { create, index } from '../controllers/pilotControllers/CommunityController';
import multer from 'multer';



const upload = multer();
const router = express.Router();
router.use(authenticateToken);
//for community
router.post('/community/create', upload.none(), create);
router.get('community/index', index);
export default router;