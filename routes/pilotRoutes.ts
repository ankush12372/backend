import express from 'express';
import { authenticateToken } from '../middleware/auth';

import multer from 'multer';



const upload = multer();
const router = express.Router();
router.use(authenticateToken);
//for community

export default router;