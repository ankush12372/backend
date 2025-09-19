import express from 'express';
import {
  createUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  updateProfile,
} from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Protect all routes with authentication
router.use(authenticateToken);

router.post('/', createUser);
router.get('/', getUsers);
router.get('/:id', getUserById);
router.put('/:id', updateUser);
router.delete('/:id', deleteUser);
router.patch('/profile', authenticateToken, updateProfile); // New endpoint for updating own profile with partial fields

export default router;