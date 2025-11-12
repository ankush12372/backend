import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import { triggerPusherEvent, PusherEvent, getPostChannel } from '../services/pusherService';

// Create a post
export const createPost = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { content, communityId, categoryId, type, subCategory, imageUrls, videoUrl } = req.body;

    if (!content || !communityId) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Content and community ID are required'
      );
    }

    // Check if user is a member of the community
    const membership = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId,
          userId: req.user.id
        }
      }
    });

    if (!membership) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'You must be a member of the community to post'
      );
    }

    const post = await prisma.post.create({
      data: {
        content,
        communityId,
        categoryId: categoryId || null,
        authorId: req.user.id,
        type: type || 'discussion',
        subCategory: subCategory || 'discussions',
        imageUrls,
        videoUrl
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true
          }
        },
        community: {
          select: {
            id: true,
            name: true
          }
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    });

    // Trigger Pusher event for real-time update
    await triggerPusherEvent(
      getPostChannel(communityId, categoryId),
      PusherEvent.POST_CREATED,
      {
        post,
        timestamp: new Date().toISOString()
      }
    );

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Post created successfully',
      post
    );
  } catch (error) {
    console.error('Error creating post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to create post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get posts from a community
export const getCommunityPosts = async (req: Request, res: Response) => {
  try {
    const { communityId } = req.params;
    const { page = '1', limit = '10', type } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { communityId };
    if (type && type !== 'all') {
      where.type = type;
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [
          { isPinned: 'desc' },
          { createdAt: 'desc' }
        ],
        include: {
          author: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true
            }
          },
          _count: {
            select: {
              comments: true,
              likes: true
            }
          }
        }
      }),
      prisma.post.count({ where })
    ]);

    // Check if current user has liked each post
    if (req.user?.id) {
      const postsWithLikeStatus = await Promise.all(
        posts.map(async (post) => {
          const userLike = await prisma.postLike.findUnique({
            where: {
              postId_userId: {
                postId: post.id,
                userId: req.user!.id
              }
            }
          });
          return {
            ...post,
            isLikedByUser: !!userLike
          };
        })
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Posts retrieved successfully',
        {
          posts: postsWithLikeStatus,
          pagination: {
            total,
            page: pageNum,
            limit: limitNum,
            totalPages: Math.ceil(total / limitNum)
          }
        }
      );
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Posts retrieved successfully',
      {
        posts,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching posts:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch posts',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get single post by ID
export const getPostById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true,
            bioText: true
          }
        },
        community: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            comments: true,
            likes: true
          }
        }
      }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    // Check if current user has liked the post
    let isLikedByUser = false;
    if (req.user?.id) {
      const userLike = await prisma.postLike.findUnique({
        where: {
          postId_userId: {
            postId: id,
            userId: req.user.id
          }
        }
      });
      isLikedByUser = !!userLike;
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Post retrieved successfully',
      {
        ...post,
        isLikedByUser
      }
    );
  } catch (error) {
    console.error('Error fetching post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Update post
export const updatePost = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;
    const { content, imageUrls, videoUrl } = req.body;

    // Check if user is the author
    const post = await prisma.post.findUnique({
      where: { id }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    if (post.authorId !== req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only the post author can update the post'
      );
    }

    const updateData: any = {};
    if (content) updateData.content = content;
    if (imageUrls !== undefined) updateData.imageUrls = imageUrls;
    if (videoUrl !== undefined) updateData.videoUrl = videoUrl;

    const updatedPost = await prisma.post.update({
      where: { id },
      data: updateData,
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true
          }
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Post updated successfully',
      updatedPost
    );
  } catch (error) {
    console.error('Error updating post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to update post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Delete post
export const deletePost = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        community: true
      }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    // Check if user is the author or community admin
    const isAuthor = post.authorId === req.user.id;
    const membership = await prisma.communityMember.findUnique({
      where: {
        communityId_userId: {
          communityId: post.communityId,
          userId: req.user.id
        }
      }
    });

    if (!isAuthor && membership?.role !== 'admin' && membership?.role !== 'moderator') {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only the post author or community admin can delete the post'
      );
    }

    await prisma.post.delete({
      where: { id }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Post deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Like/Unlike a post
export const togglePostLike = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    // Check if post exists
    const post = await prisma.post.findUnique({
      where: { id }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    // Check if user already liked the post
    const existingLike = await prisma.postLike.findUnique({
      where: {
        postId_userId: {
          postId: id,
          userId: req.user.id
        }
      }
    });

    if (existingLike) {
      // Unlike the post
      await prisma.postLike.delete({
        where: {
          postId_userId: {
            postId: id,
            userId: req.user.id
          }
        }
      });

      await prisma.post.update({
        where: { id },
        data: {
          likeCount: {
            decrement: 1
          }
        }
      });

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post unliked successfully',
        { liked: false }
      );
    } else {
      // Like the post
      await prisma.postLike.create({
        data: {
          postId: id,
          userId: req.user.id
        }
      });

      await prisma.post.update({
        where: { id },
        data: {
          likeCount: {
            increment: 1
          }
        }
      });

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post liked successfully',
        { liked: true }
      );
    }
  } catch (error) {
    console.error('Error toggling post like:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to like/unlike post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Create a comment on a post
export const createComment = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { postId } = req.params;
    const { content, parentId } = req.body;

    if (!content) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        'Content is required'
      );
    }

    // Check if post exists
    const post = await prisma.post.findUnique({
      where: { id: postId }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    const comment = await prisma.comment.create({
      data: {
        content,
        postId,
        authorId: req.user.id,
        parentId: parentId || null
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true
          }
        }
      }
    });

    // Increment comment count on post
    await prisma.post.update({
      where: { id: postId },
      data: {
        commentCount: {
          increment: 1
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.CREATED,
      'Comment created successfully',
      comment
    );
  } catch (error) {
    console.error('Error creating comment:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to create comment',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get comments for a post
export const getPostComments = async (req: Request, res: Response) => {
  try {
    const { postId } = req.params;
    const { page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Get only top-level comments (parentId is null)
    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: {
          postId,
          parentId: null
        },
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true
            }
          },
          replies: {
            include: {
              author: {
                select: {
                  id: true,
                  fullName: true,
                  avatarUrl: true,
                  role: true
                }
              }
            },
            orderBy: { createdAt: 'asc' }
          },
          _count: {
            select: {
              likes: true,
              replies: true
            }
          }
        }
      }),
      prisma.comment.count({
        where: {
          postId,
          parentId: null
        }
      })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Comments retrieved successfully',
      {
        comments,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching comments:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch comments',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Delete comment
export const deleteComment = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: {
        post: true
      }
    });

    if (!comment) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Comment not found'
      );
    }

    // Check if user is the author
    if (comment.authorId !== req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.FORBIDDEN,
        'Only the comment author can delete the comment'
      );
    }

    // Count replies to subtract from post comment count
    const replyCount = await prisma.comment.count({
      where: { parentId: id }
    });

    await prisma.comment.delete({
      where: { id }
    });

    // Decrement comment count (including replies)
    await prisma.post.update({
      where: { id: comment.postId },
      data: {
        commentCount: {
          decrement: 1 + replyCount
        }
      }
    });

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Comment deleted successfully'
    );
  } catch (error) {
    console.error('Error deleting comment:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to delete comment',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Like/Unlike a comment
export const toggleCommentLike = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { id } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id }
    });

    if (!comment) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Comment not found'
      );
    }

    const existingLike = await prisma.commentLike.findUnique({
      where: {
        commentId_userId: {
          commentId: id,
          userId: req.user.id
        }
      }
    });

    if (existingLike) {
      await prisma.commentLike.delete({
        where: {
          commentId_userId: {
            commentId: id,
            userId: req.user.id
          }
        }
      });

      await prisma.comment.update({
        where: { id },
        data: {
          likeCount: {
            decrement: 1
          }
        }
      });

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Comment unliked successfully',
        { liked: false }
      );
    } else {
      await prisma.commentLike.create({
        data: {
          commentId: id,
          userId: req.user.id
        }
      });

      await prisma.comment.update({
        where: { id },
        data: {
          likeCount: {
            increment: 1
          }
        }
      });

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Comment liked successfully',
        { liked: true }
      );
    }
  } catch (error) {
    console.error('Error toggling comment like:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to like/unlike comment',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};
