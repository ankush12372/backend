import { Request, Response } from 'express';
import prisma from '../config/database';
import { sendResponse, HTTP_STATUS } from '../utils/response';
import { triggerPusherEvent, PusherEvent, getPostChannel } from '../services/pusherService';
import S3Service from "../services/S3Service";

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

    const { content, communityId, categoryId, type, subCategory, videoUrl, title } = req.body;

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
          communityId: communityId,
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

    // Handle image upload
    let imageUrl: string | undefined;
    if (req.file) {
      imageUrl = await S3Service.uploadFile(
        req.file,
        "posts/images"
      );
    }

    const post = await prisma.post.create({
      data: {
        content,
        title,
        communityId,
        categoryId: categoryId || null,
        authorId: req.user.id,
        type: type || 'discussion',
        subCategory: subCategory || 'discussions',
        imageUrls: imageUrl ? [imageUrl] : "",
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
    const { page = '1', limit = '10', type, categoryId, subCategory } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { communityId };

    if (type && type !== 'all') {
      where.type = type;
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (subCategory) {
      where.subCategory = subCategory;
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
      }),
      prisma.post.count({ where })
    ]);

    // Check if current user has liked/saved each post
    if (req.user?.id) {
      const postsWithUserStatus = await Promise.all(
        posts.map(async (post) => {
          const [userLike, userSave] = await Promise.all([
            prisma.postLike.findUnique({
              where: {
                postId_userId: {
                  postId: post.id,
                  userId: req.user!.id
                }
              }
            }),
            prisma.savedPost.findUnique({
              where: {
                postId_userId: {
                  postId: post.id,
                  userId: req.user!.id
                }
              }
            })
          ]);

          return {
            ...post,
            isLikedByUser: !!userLike,
            isSavedByUser: !!userSave
          };
        })
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Posts retrieved successfully',
        {
          posts: postsWithUserStatus,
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
    let isSavedByUser = false;
    if (req.user?.id) {
      const [userLike, userSave] = await Promise.all([
        prisma.postLike.findUnique({
          where: {
            postId_userId: {
              postId: id,
              userId: req.user.id
            }
          }
        }),
        prisma.savedPost.findUnique({
          where: {
            postId_userId: {
              postId: id,
              userId: req.user.id
            }
          }
        })
      ]);
      isLikedByUser = !!userLike;
      isSavedByUser = !!userSave;
    }

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Post retrieved successfully',
      {
        ...post,
        isLikedByUser,
        isSavedByUser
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
      getPostChannel(updatedPost.communityId, updatedPost.categoryId || undefined),
      PusherEvent.POST_UPDATED,
      {
        post: updatedPost,
        timestamp: new Date().toISOString()
      }
    );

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

    // Trigger Pusher event for real-time deletion
    await triggerPusherEvent(
      getPostChannel(post.communityId, post.categoryId || undefined),
      PusherEvent.POST_DELETED,
      {
        postId: id,
        communityId: post.communityId,
        categoryId: post.categoryId,
        timestamp: new Date().toISOString()
      }
    );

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

      const updatedPost = await prisma.post.update({
        where: { id },
        data: {
          likeCount: {
            decrement: 1
          }
        },
        select: { likeCount: true, communityId: true, categoryId: true }
      });

      // Trigger Pusher event for real-time update
      await triggerPusherEvent(
        getPostChannel(updatedPost.communityId, updatedPost.categoryId || undefined),
        PusherEvent.POST_UNLIKED,
        {
          postId: id,
          userId: req.user.id,
          likeCount: updatedPost.likeCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post unliked successfully',
        { postId: id, isLikedByUser: false, likeCount: updatedPost.likeCount }
      );
    } else {
      // Like the post
      await prisma.postLike.create({
        data: {
          postId: id,
          userId: req.user.id
        }
      });

      const updatedPost = await prisma.post.update({
        where: { id },
        data: {
          likeCount: {
            increment: 1
          }
        },
        select: { likeCount: true, communityId: true, categoryId: true }
      });

      // Trigger Pusher event for real-time update
      await triggerPusherEvent(
        getPostChannel(updatedPost.communityId, updatedPost.categoryId || undefined),
        PusherEvent.POST_LIKED,
        {
          postId: id,
          userId: req.user.id,
          likeCount: updatedPost.likeCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post liked successfully',
        { postId: id, isLikedByUser: true, likeCount: updatedPost.likeCount }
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
    const updatedPost = await prisma.post.update({
      where: { id: postId },
      data: {
        commentCount: {
          increment: 1
        }
      },
      select: { commentCount: true, communityId: true, categoryId: true }
    });

    // Trigger Pusher event for real-time comment
    await triggerPusherEvent(
      getPostChannel(updatedPost.communityId, updatedPost.categoryId || undefined),
      PusherEvent.COMMENT_CREATED,
      {
        postId,
        comment,
        commentCount: updatedPost.commentCount,
        timestamp: new Date().toISOString()
      }
    );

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
    const updatedPost = await prisma.post.update({
      where: { id: comment.postId },
      data: {
        commentCount: {
          decrement: 1 + replyCount
        }
      },
      select: { commentCount: true, communityId: true, categoryId: true }
    });

    // Trigger Pusher event for real-time comment deletion
    await triggerPusherEvent(
      getPostChannel(updatedPost.communityId, updatedPost.categoryId || undefined),
      PusherEvent.COMMENT_DELETED,
      {
        postId: comment.postId,
        commentId: id,
        commentCount: updatedPost.commentCount,
        timestamp: new Date().toISOString()
      }
    );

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

      const updatedComment = await prisma.comment.update({
        where: { id },
        data: {
          likeCount: {
            decrement: 1
          }
        },
        select: { likeCount: true, postId: true, post: { select: { communityId: true, categoryId: true } } }
      });

      // Trigger Pusher event for real-time comment unlike
      await triggerPusherEvent(
        getPostChannel(updatedComment.post.communityId, updatedComment.post.categoryId || undefined),
        PusherEvent.COMMENT_UNLIKED,
        {
          commentId: id,
          postId: updatedComment.postId,
          userId: req.user.id,
          likeCount: updatedComment.likeCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Comment unliked successfully',
        { liked: false, likeCount: updatedComment.likeCount }
      );
    } else {
      await prisma.commentLike.create({
        data: {
          commentId: id,
          userId: req.user.id
        }
      });

      const updatedComment = await prisma.comment.update({
        where: { id },
        data: {
          likeCount: {
            increment: 1
          }
        },
        select: { likeCount: true, postId: true, post: { select: { communityId: true, categoryId: true } } }
      });

      // Trigger Pusher event for real-time comment like
      await triggerPusherEvent(
        getPostChannel(updatedComment.post.communityId, updatedComment.post.categoryId || undefined),
        PusherEvent.COMMENT_LIKED,
        {
          commentId: id,
          postId: updatedComment.postId,
          userId: req.user.id,
          likeCount: updatedComment.likeCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Comment liked successfully',
        { liked: true, likeCount: updatedComment.likeCount }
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

// Save/Unsave a post
export const toggleSavePost = async (req: Request, res: Response) => {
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
      select: { id: true, communityId: true, categoryId: true }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    const existingSave = await prisma.savedPost.findUnique({
      where: {
        postId_userId: {
          postId: id,
          userId: req.user.id
        }
      }
    });

    if (existingSave) {
      // Unsave
      await prisma.savedPost.delete({
        where: {
          postId_userId: {
            postId: id,
            userId: req.user.id
          }
        }
      });

      const updatedPost = await prisma.post.update({
        where: { id },
        data: { saveCount: { decrement: 1 } },
        select: { saveCount: true }
      });

      await triggerPusherEvent(
        getPostChannel(post.communityId, post.categoryId || undefined),
        PusherEvent.POST_UNSAVED,
        {
          postId: id,
          userId: req.user.id,
          saveCount: updatedPost.saveCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post unsaved successfully',
        { postId: id, isSavedByUser: false, saveCount: updatedPost.saveCount }
      );
    } else {
      // Save
      await prisma.savedPost.create({
        data: {
          postId: id,
          userId: req.user.id
        }
      });

      const updatedPost = await prisma.post.update({
        where: { id },
        data: { saveCount: { increment: 1 } },
        select: { saveCount: true }
      });

      await triggerPusherEvent(
        getPostChannel(post.communityId, post.categoryId || undefined),
        PusherEvent.POST_SAVED,
        {
          postId: id,
          userId: req.user.id,
          saveCount: updatedPost.saveCount,
          timestamp: new Date().toISOString()
        }
      );

      return sendResponse(
        res,
        HTTP_STATUS.OK,
        'Post saved successfully',
        { postId: id, isSavedByUser: true, saveCount: updatedPost.saveCount }
      );
    }
  } catch (error) {
    console.error('Error toggling save post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to save/unsave post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Share a post
export const sharePost = async (req: Request, res: Response) => {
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
      select: { id: true, communityId: true, categoryId: true }
    });

    if (!post) {
      return sendResponse(
        res,
        HTTP_STATUS.NOT_FOUND,
        'Post not found'
      );
    }

    // Record the share
    await prisma.postShare.create({
      data: {
        postId: id,
        userId: req.user.id
      }
    });

    // Increment share count
    const updatedPost = await prisma.post.update({
      where: { id },
      data: { shareCount: { increment: 1 } },
      select: { shareCount: true }
    });

    await triggerPusherEvent(
      getPostChannel(post.communityId, post.categoryId || undefined),
      PusherEvent.POST_SHARED,
      {
        postId: id,
        userId: req.user.id,
        shareCount: updatedPost.shareCount,
        timestamp: new Date().toISOString()
      }
    );

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Post shared successfully',
      { shareCount: updatedPost.shareCount }
    );
  } catch (error) {
    console.error('Error sharing post:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to share post',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

// Get saved posts for current user
export const getSavedPosts = async (req: Request, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return sendResponse(
        res,
        HTTP_STATUS.UNAUTHORIZED,
        'User not authenticated'
      );
    }

    const { page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const [savedPosts, total] = await Promise.all([
      prisma.savedPost.findMany({
        where: { userId: req.user.id },
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          post: {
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
              },
              _count: {
                select: {
                  comments: true,
                  likes: true
                }
              }
            }
          }
        }
      }),
      prisma.savedPost.count({ where: { userId: req.user.id } })
    ]);

    return sendResponse(
      res,
      HTTP_STATUS.OK,
      'Saved posts retrieved successfully',
      {
        posts: savedPosts.map(sp => ({ ...sp.post, savedAt: sp.createdAt })),
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        }
      }
    );
  } catch (error) {
    console.error('Error fetching saved posts:', error);
    return sendResponse(
      res,
      HTTP_STATUS.BAD_REQUEST,
      'Unable to fetch saved posts',
      null,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

