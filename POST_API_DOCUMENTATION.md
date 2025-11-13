# Post API Documentation with Pusher Real-Time Events

## Overview
Complete API for post management with real-time updates via Pusher, including creating posts, likes, comments, saves, and shares.

---

## 📡 Pusher Real-Time Events

### How It Works
When any user performs an action (like, comment, share, save), the backend **automatically triggers a Pusher event** to all connected users. This means:
- ✅ No polling needed
- ✅ Instant updates for all users
- ✅ Real-time like counts, comment counts, etc.
- ✅ Live feed updates

### Channel Structure
- **Community Channel**: `community-{communityId}` - All posts in a community
- **Category Channel**: `community-{communityId}-category-{categoryId}` - Posts in specific category
- **Post Detail Channel**: `post-{postId}` - Updates for a specific post

### Events
```typescript
enum PusherEvent {
  POST_CREATED = 'post-created',
  POST_UPDATED = 'post-updated',
  POST_DELETED = 'post-deleted',
  POST_LIKED = 'post-liked',
  POST_UNLIKED = 'post-unliked',
  POST_SAVED = 'post-saved',
  POST_UNSAVED = 'post-unsaved',
  POST_SHARED = 'post-shared',
  COMMENT_CREATED = 'comment-created',
  COMMENT_DELETED = 'comment-deleted',
  COMMENT_LIKED = 'comment-liked',
  COMMENT_UNLIKED = 'comment-unliked',
  USER_JOINED = 'user-joined',
  USER_LEFT = 'user-left'
}
```

---

## 🔌 Frontend Pusher Setup

### 1. Install Pusher Client
```bash
npm install pusher-js
```

### 2. Initialize Pusher
```typescript
import Pusher from 'pusher-js';

const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
});
```

### 3. Subscribe to Channels
```typescript
// Subscribe to community feed
const communityChannel = pusher.subscribe('community-{communityId}');

// Subscribe to specific category in community
const categoryChannel = pusher.subscribe('community-{communityId}-category-{categoryId}');

// Subscribe to specific post updates
const postChannel = pusher.subscribe('post-{postId}');
```

### 4. Listen to Events
```typescript
// Listen for new posts
communityChannel.bind('post-created', (data) => {
  console.log('New post:', data.post);
  // Automatically add to feed - no refresh needed!
  setPosts(prev => [data.post, ...prev]);
});

// Listen for post likes - REAL-TIME UPDATE
communityChannel.bind('post-liked', (data) => {
  console.log('Post liked in real-time!', data);
  // Update like count instantly for all users
  setPosts(prev => prev.map(post => 
    post.id === data.postId 
      ? { ...post, likeCount: data.likeCount } 
      : post
  ));
});

// Listen for post unlikes - REAL-TIME UPDATE
communityChannel.bind('post-unliked', (data) => {
  console.log('Post unliked in real-time!', data);
  setPosts(prev => prev.map(post => 
    post.id === data.postId 
      ? { ...post, likeCount: data.likeCount } 
      : post
  ));
});

// Listen for comments - REAL-TIME UPDATE
communityChannel.bind('comment-created', (data) => {
  console.log('New comment in real-time!', data);
  // Update comment count instantly
  setPosts(prev => prev.map(post => 
    post.id === data.postId 
      ? { ...post, commentCount: data.commentCount } 
      : post
  ));
  // If on post detail page, add comment to list
  if (currentPostId === data.postId) {
    setComments(prev => [...prev, data.comment]);
  }
});

// Listen for comment deletion - REAL-TIME UPDATE
communityChannel.bind('comment-deleted', (data) => {
  console.log('Comment deleted in real-time!', data);
  setPosts(prev => prev.map(post => 
    post.id === data.postId 
      ? { ...post, commentCount: data.commentCount } 
      : post
  ));
  setComments(prev => prev.filter(c => c.id !== data.commentId));
});

// Listen for comment likes - REAL-TIME UPDATE
communityChannel.bind('comment-liked', (data) => {
  console.log('Comment liked in real-time!', data);
  setComments(prev => prev.map(comment => 
    comment.id === data.commentId 
      ? { ...comment, likeCount: data.likeCount } 
      : comment
  ));
});

// Listen for shares - REAL-TIME UPDATE
communityChannel.bind('post-shared', (data) => {
  console.log('Post shared in real-time!', data);
  setPosts(prev => prev.map(post => 
    post.id === data.postId 
      ? { ...post, shareCount: data.shareCount } 
      : post
  ));
});

// Listen for saves - REAL-TIME NOTIFICATION
communityChannel.bind('post-saved', (data) => {
  console.log('Post saved:', data);
  // Optionally show notification or update UI
});

communityChannel.bind('post-unsaved', (data) => {
  console.log('Post unsaved:', data);
});
```

### 5. Cleanup
```typescript
useEffect(() => {
  const channel = pusher.subscribe('community-123');
  
  channel.bind('post-created', handleNewPost);
  channel.bind('post-liked', handleLike);
  
  return () => {
    channel.unbind_all();
    channel.unsubscribe();
  };
}, [communityId]);
```

---

## 📝 API Endpoints

### 1. Create Post
**POST** `/api/posts`

**Headers:**
```
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "content": "This is my post content with emojis 🚀",
  "communityId": "8a2ece3b-bb38-4b33-976f-595fc408538f",
  "categoryId": "category-id-here", // Optional for admin community
  "type": "discussion", // discussion, poll, event, lesson, webinar, podcast, video, session, channel
  "subCategory": "discussions", // discussions, lessons, calendar, members, leaderboard, events, rewards
  "imageUrls": ["https://...", "https://..."], // Optional
  "videoUrl": "https://..." // Optional
}
```

**Response:**
```json
{
  "status": 201,
  "message": "Post created successfully",
  "data": {
    "id": "post-id",
    "content": "This is my post content with emojis 🚀",
    "communityId": "...",
    "categoryId": "...",
    "authorId": "...",
    "type": "discussion",
    "subCategory": "discussions",
    "imageUrls": null,
    "videoUrl": null,
    "likeCount": 0,
    "commentCount": 0,
    "shareCount": 0,
    "saveCount": 0,
    "isPinned": false,
    "createdAt": "2025-11-14T...",
    "updatedAt": "2025-11-14T...",
    "author": {
      "id": "...",
      "fullName": "John Doe",
      "avatarUrl": "...",
      "role": "pilot"
    },
    "community": {
      "id": "...",
      "name": "Hubpilot Community"
    },
    "category": {
      "id": "...",
      "name": "Finance",
      "slug": "finance"
    }
  }
}
```

**Pusher Event Triggered:**
- Channel: `community-{communityId}-category-{categoryId}`
- Event: `post-created`
- Data: `{ post, timestamp }`

---

### 2. Get Community Posts
**GET** `/api/posts/community/:communityId`

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Posts per page (default: 10)
- `type` - Filter by post type (optional): `all`, `discussion`, `poll`, `event`, etc.
- `categoryId` - Filter by category (optional)
- `subCategory` - Filter by subcategory (optional): `discussions`, `lessons`, etc.

**Example:**
```
GET /api/posts/community/8a2ece3b-bb38-4b33-976f-595fc408538f?page=1&limit=10&type=discussion&categoryId=cat-123&subCategory=discussions
```

**Response:**
```json
{
  "status": 200,
  "message": "Posts retrieved successfully",
  "data": {
    "posts": [
      {
        "id": "...",
        "content": "Post content...",
        "type": "discussion",
        "subCategory": "discussions",
        "likeCount": 42,
        "commentCount": 15,
        "shareCount": 8,
        "saveCount": 23,
        "isPinned": false,
        "createdAt": "...",
        "author": { ... },
        "community": { ... },
        "category": { ... },
        "_count": {
          "comments": 15,
          "likes": 42,
          "savedBy": 23,
          "shares": 8
        },
        "isLikedByUser": true,
        "isSavedByUser": false
      }
    ],
    "pagination": {
      "total": 120,
      "page": 1,
      "limit": 10,
      "totalPages": 12
    }
  }
}
```

---

### 3. Like/Unlike Post
**POST** `/api/posts/:id/like`

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```json
{
  "status": 200,
  "message": "Post liked successfully",
  "data": {
    "liked": true,
    "likeCount": 43
  }
}
```

**Pusher Event Triggered (Automatic):**
- Channel: `community-{communityId}-category-{categoryId}`
- Event: `post-liked` or `post-unliked`
- Data: `{ postId, userId, likeCount, timestamp }`
- **All connected users receive this update in real-time!**

---

### 4. Save/Unsave Post
**POST** `/api/posts/:id/save`

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```json
{
  "status": 200,
  "message": "Post saved successfully",
  "data": {
    "saved": true
  }
}
```

**Pusher Event Triggered:**
- Channel: `community-{communityId}-category-{categoryId}`
- Event: `post-saved` or `post-unsaved`
- Data: `{ postId, userId, timestamp }`

---

### 5. Share Post
**POST** `/api/posts/:id/share`

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```json
{
  "status": 200,
  "message": "Post shared successfully",
  "data": {
    "shareCount": 9
  }
}
```

**Pusher Event Triggered:**
- Channel: `community-{communityId}-category-{categoryId}`
- Event: `post-shared`
- Data: `{ postId, userId, shareCount, timestamp }`

---

### 6. Get Saved Posts
**GET** `/api/posts/saved`

**Headers:**
```
Authorization: Bearer {token}
```

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Posts per page (default: 10)

**Response:**
```json
{
  "status": 200,
  "message": "Saved posts retrieved successfully",
  "data": {
    "posts": [
      {
        "id": "...",
        "content": "Saved post content...",
        "savedAt": "2025-11-14T...",
        "author": { ... },
        "community": { ... },
        "category": { ... },
        "_count": { ... }
      }
    ],
    "pagination": {
      "total": 35,
      "page": 1,
      "limit": 10,
      "totalPages": 4
    }
  }
}
```

---

### 7. Create Comment
**POST** `/api/posts/:postId/comments`

**Headers:**
```
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "content": "This is my comment!",
  "parentId": "comment-id" // Optional, for replies
}
```

**Response:**
```json
{
  "status": 201,
  "message": "Comment created successfully",
  "data": {
    "id": "comment-id",
    "content": "This is my comment!",
    "postId": "...",
    "authorId": "...",
    "parentId": null,
    "likeCount": 0,
    "createdAt": "...",
    "author": {
      "id": "...",
      "fullName": "John Doe",
      "avatarUrl": "...",
      "role": "pilot"
    }
  }
}
```

**Pusher Event Triggered:**
- Channel: `post-{postId}`
- Event: `comment-created`
- Data: `{ comment, timestamp }`

---

### 8. Like/Unlike Comment
**POST** `/api/posts/comments/:id/like`

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```json
{
  "status": 200,
  "message": "Comment liked successfully",
  "data": {
    "liked": true
  }
}
```

**Pusher Event Triggered:**
- Channel: `post-{postId}`
- Event: `comment-liked` or `comment-unliked`
- Data: `{ commentId, userId, timestamp }`

---

## 🎯 React/Next.js Implementation Examples

### Custom Hook for Post Feed
```typescript
import { useEffect, useState } from 'react';
import Pusher from 'pusher-js';

export function usePostFeed(communityId: string, categoryId?: string) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch initial posts
    const fetchPosts = async () => {
      const response = await fetch(
        `/api/posts/community/${communityId}?categoryId=${categoryId || ''}`
      );
      const data = await response.json();
      setPosts(data.data.posts);
      setLoading(false);
    };

    fetchPosts();

    // Setup Pusher
    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: 'ap2'
    });

    const channelName = categoryId
      ? `community-${communityId}-category-${categoryId}`
      : `community-${communityId}`;

    const channel = pusher.subscribe(channelName);

    // Real-time post created
    channel.bind('post-created', (data: any) => {
      setPosts(prev => [data.post, ...prev]);
    });

    // Real-time post liked
    channel.bind('post-liked', (data: any) => {
      setPosts(prev =>
        prev.map(post =>
          post.id === data.postId
            ? { ...post, likeCount: data.likeCount }
            : post
        )
      );
    });

    // Real-time post shared
    channel.bind('post-shared', (data: any) => {
      setPosts(prev =>
        prev.map(post =>
          post.id === data.postId
            ? { ...post, shareCount: data.shareCount }
            : post
        )
      );
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
    };
  }, [communityId, categoryId]);

  return { posts, loading };
}
```

### Post Card Component with Actions
```typescript
'use client';

import { useState } from 'react';

export function PostCard({ post }: { post: any }) {
  const [isLiked, setIsLiked] = useState(post.isLikedByUser);
  const [isSaved, setIsSaved] = useState(post.isSavedByUser);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [shareCount, setShareCount] = useState(post.shareCount);

  const handleLike = async () => {
    const response = await fetch(`/api/posts/${post.id}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    setIsLiked(data.data.liked);
    setLikeCount(data.data.likeCount);
  };

  const handleSave = async () => {
    const response = await fetch(`/api/posts/${post.id}/save`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    setIsSaved(data.data.saved);
  };

  const handleShare = async () => {
    const response = await fetch(`/api/posts/${post.id}/share`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    setShareCount(data.data.shareCount);
    // Show share dialog
  };

  return (
    <div className="post-card">
      <div className="post-header">
        <img src={post.author.avatarUrl} alt={post.author.fullName} />
        <div>
          <h4>{post.author.fullName}</h4>
          <span>{post.author.role}</span>
        </div>
      </div>

      <div className="post-content">
        <p>{post.content}</p>
      </div>

      <div className="post-actions">
        <button onClick={handleLike} className={isLiked ? 'active' : ''}>
          ❤️ {likeCount}
        </button>
        <button onClick={() => {}}>💬 {post.commentCount}</button>
        <button onClick={handleShare}>🔗 {shareCount}</button>
        <button onClick={handleSave} className={isSaved ? 'active' : ''}>
          {isSaved ? '🔖' : '📑'} Save
        </button>
      </div>
    </div>
  );
}
```

---

## 🔐 Environment Variables

Add to `.env`:
```env
# Pusher Configuration
PUSHER_APP_ID=your_app_id
PUSHER_KEY=your_key
PUSHER_SECRET=your_secret
PUSHER_CLUSTER=ap2
```

Add to `.env.local` (Frontend):
```env
NEXT_PUBLIC_PUSHER_KEY=your_key
NEXT_PUBLIC_PUSHER_CLUSTER=ap2
```

---

## 📊 Database Schema

### Post Model
```prisma
model Post {
  id           String   @id @default(uuid())
  content      String   @db.Text
  communityId  String
  categoryId   String?  // Optional for user-created communities
  authorId     String
  type         PostType @default(discussion)
  subCategory  SubCategory @default(discussions)
  imageUrls    Json?
  videoUrl     String?
  likeCount    Int @default(0)
  commentCount Int @default(0)
  shareCount   Int @default(0)
  saveCount    Int @default(0)
  isPinned     Boolean @default(false)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  comments Comment[]
  likes    PostLike[]
  savedBy  SavedPost[]
  shares   PostShare[]
}
```

---

## ✅ Testing Checklist

- [x] Create post
- [x] Get community posts with filters
- [x] Like/unlike post with real-time updates
- [x] Save/unsave post
- [x] Share post
- [x] Get saved posts
- [x] Create comment
- [x] Like/unlike comment
- [x] Pusher events for all actions
- [x] User status (liked, saved) in responses
- [x] Auto-join default community for pilots
- [x] Seeded 12 sample posts

---

## 🚀 Next Steps

1. Test all endpoints with Postman
2. Implement frontend with Pusher subscriptions
3. Add notification system for likes/comments
4. Implement post editing
5. Add poll functionality with voting
6. Implement image/video uploads with S3
