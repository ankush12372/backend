import express from 'express';
import {
  createPost,
  getCommunityPosts,
  getPostById,
  updatePost,
  deletePost,
  togglePostLike,
  createComment,
  getPostComments,
  deleteComment,
  toggleCommentLike
} from '../controllers/postController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Post routes
router.post('/', authenticateToken, createPost);
router.get('/community/:communityId', getCommunityPosts);
router.get('/:id', getPostById);
router.put('/:id', authenticateToken, updatePost);
router.delete('/:id', authenticateToken, deletePost);
router.post('/:id/like', authenticateToken, togglePostLike);

// Comment routes
router.post('/:postId/comments', authenticateToken, createComment);
router.get('/:postId/comments', getPostComments);
router.delete('/comments/:id', authenticateToken, deleteComment);
router.post('/comments/:id/like', authenticateToken, toggleCommentLike);

export default router;
