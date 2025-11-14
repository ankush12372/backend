import express from 'express';
import {
  createPost,
  getCommunityPosts,
  getPostById,
  updatePost,
  deletePost,
  togglePostLike,
  toggleSavePost,
  sharePost,
  getSavedPosts,
  createComment,
  getPostComments,
  deleteComment,
  toggleCommentLike
} from '../controllers/postController';
import { authenticateToken, optionalAuthenticateToken } from '../middleware/auth';
import multer from 'multer';

const router = express.Router();
const upload = multer();

// Post routes
router.post('/', authenticateToken, upload.single('image'), createPost);
router.get('/community/:communityId', optionalAuthenticateToken, getCommunityPosts);
router.get('/saved', authenticateToken, getSavedPosts);
router.get('/:id', optionalAuthenticateToken, getPostById);
router.put('/:id', authenticateToken, updatePost);
router.delete('/:id', authenticateToken, deletePost);
router.post('/:id/like', authenticateToken, togglePostLike);
router.post('/:id/save', authenticateToken, toggleSavePost);
router.post('/:id/share', authenticateToken, sharePost);

// Comment routes
router.post('/:postId/comments', authenticateToken, createComment);
router.get('/:postId/comments', optionalAuthenticateToken, getPostComments);
router.delete('/comments/:id', authenticateToken, deleteComment);
router.post('/comments/:id/like', authenticateToken, toggleCommentLike);

export default router;