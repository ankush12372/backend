# Real-Time Pusher Events Testing Guide

## 🚀 How Real-Time Events Work

### The Flow:
```
User A likes a post → Backend API → Pusher Server → All Connected Users (A, B, C, D...)
                                                   ↓
                                            Instant UI Update!
```

## 🧪 Testing Real-Time Updates

### Setup Two Browser Windows

**Window 1 (User A):**
```javascript
// Subscribe to community feed
const pusher = new Pusher('your-key', { cluster: 'ap2' });
const channel = pusher.subscribe('community-8a2ece3b-bb38-4b33-976f-595fc408538f');

// Listen for likes
channel.bind('post-liked', (data) => {
  console.log('👍 Someone liked a post!', data);
  // Update UI instantly
  document.querySelector(`#post-${data.postId} .like-count`).textContent = data.likeCount;
});

// Listen for comments
channel.bind('comment-created', (data) => {
  console.log('💬 New comment!', data);
  // Add comment to UI
  document.querySelector(`#post-${data.postId} .comment-count`).textContent = data.commentCount;
});
```

**Window 2 (User B):**
```javascript
// Same setup as User A
const pusher = new Pusher('your-key', { cluster: 'ap2' });
const channel = pusher.subscribe('community-8a2ece3b-bb38-4b33-976f-595fc408538f');

channel.bind_all((eventName, data) => {
  console.log('Event received:', eventName, data);
});
```

### Test Scenarios

#### Scenario 1: Real-Time Likes
1. **User B** likes a post via API:
   ```bash
   POST /api/posts/{postId}/like
   Authorization: Bearer {userB_token}
   ```

2. **What happens:**
   - Backend processes the like
   - Backend triggers Pusher event: `post-liked`
   - **User A's browser immediately shows**: "Like count: 43"
   - **User B's browser immediately shows**: "Like count: 43"
   - **User C, D, E... all see the update in real-time!**

3. **No refresh needed!** ✨

#### Scenario 2: Real-Time Comments
1. **User A** creates a comment:
   ```bash
   POST /api/posts/{postId}/comments
   Authorization: Bearer {userA_token}
   Body: { "content": "Great post!" }
   ```

2. **What happens:**
   - Backend creates comment in database
   - Backend triggers Pusher event: `comment-created`
   - **All users** see:
     - Comment count updates: "15 → 16"
     - New comment appears in comment list
     - No page refresh!

#### Scenario 3: Real-Time Shares
1. **User C** shares a post:
   ```bash
   POST /api/posts/{postId}/share
   Authorization: Bearer {userC_token}
   ```

2. **What happens:**
   - Backend records the share
   - Backend triggers Pusher event: `post-shared`
   - **All connected users** see share count update instantly
   - Share animation plays for all users

---

## 📱 React Component Example

```typescript
'use client';

import { useEffect, useState } from 'react';
import Pusher from 'pusher-js';

export function PostFeed({ communityId }: { communityId: string }) {
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    // Fetch initial posts
    fetch(`/api/posts/community/${communityId}`)
      .then(res => res.json())
      .then(data => setPosts(data.data.posts));

    // Setup Pusher for real-time updates
    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: 'ap2'
    });

    const channel = pusher.subscribe(`community-${communityId}`);

    // 1️⃣ Real-time POST LIKES
    channel.bind('post-liked', (data: any) => {
      console.log('🔥 Post liked in real-time!', data);
      setPosts(prev => prev.map(post => 
        post.id === data.postId 
          ? { ...post, likeCount: data.likeCount }
          : post
      ));
    });

    channel.bind('post-unliked', (data: any) => {
      console.log('💔 Post unliked in real-time!', data);
      setPosts(prev => prev.map(post => 
        post.id === data.postId 
          ? { ...post, likeCount: data.likeCount }
          : post
      ));
    });

    // 2️⃣ Real-time COMMENTS
    channel.bind('comment-created', (data: any) => {
      console.log('💬 New comment in real-time!', data);
      setPosts(prev => prev.map(post => 
        post.id === data.postId 
          ? { ...post, commentCount: data.commentCount }
          : post
      ));
      // Optional: Show notification
      toast.success(`New comment on post!`);
    });

    channel.bind('comment-deleted', (data: any) => {
      setPosts(prev => prev.map(post => 
        post.id === data.postId 
          ? { ...post, commentCount: data.commentCount }
          : post
      ));
    });

    // 3️⃣ Real-time COMMENT LIKES
    channel.bind('comment-liked', (data: any) => {
      console.log('❤️ Comment liked in real-time!', data);
      // Update comment like count if viewing comments
    });

    // 4️⃣ Real-time SHARES
    channel.bind('post-shared', (data: any) => {
      console.log('🔗 Post shared in real-time!', data);
      setPosts(prev => prev.map(post => 
        post.id === data.postId 
          ? { ...post, shareCount: data.shareCount }
          : post
      ));
    });

    // 5️⃣ Real-time NEW POSTS
    channel.bind('post-created', (data: any) => {
      console.log('✨ New post created in real-time!', data);
      setPosts(prev => [data.post, ...prev]);
      // Show notification: "New post from John Doe"
      toast.info(`New post from ${data.post.author.fullName}`);
    });

    // Cleanup
    return () => {
      channel.unbind_all();
      channel.unsubscribe();
    };
  }, [communityId]);

  return (
    <div className="post-feed">
      {posts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
}
```

---

## 🎯 What Gets Updated in Real-Time

| Action | What All Users See Instantly |
|--------|------------------------------|
| Someone likes a post | Like count updates, heart animation |
| Someone unlikes a post | Like count decreases |
| Someone comments | Comment count updates, new comment appears |
| Someone deletes comment | Comment removed, count decreases |
| Someone likes a comment | Comment like count updates |
| Someone shares | Share count updates |
| Someone creates post | New post appears at top of feed |

---

## 🔥 Performance Notes

### Efficient Updates
- Only the specific post/comment that changed gets updated
- No full page refresh
- No polling every X seconds
- Minimal data transfer (only the changes)

### Scalability
- Pusher handles millions of concurrent connections
- Events are delivered in milliseconds
- Works across tabs, devices, and users

---

## 🧪 Postman Testing

### Test Real-Time Likes

1. **Open Browser Console** and run:
```javascript
const pusher = new Pusher('your-key', { cluster: 'ap2' });
const channel = pusher.subscribe('community-8a2ece3b-bb38-4b33-976f-595fc408538f');
channel.bind('post-liked', data => console.log('LIKE EVENT:', data));
```

2. **In Postman**, like a post:
```
POST http://localhost:5000/api/posts/{postId}/like
Authorization: Bearer {your_token}
```

3. **Browser Console** will immediately show:
```
LIKE EVENT: {
  postId: "...",
  userId: "...",
  likeCount: 43,
  timestamp: "2025-11-14T..."
}
```

4. **Magic! ✨** No API call needed from the browser!

---

## 🎨 UI Enhancements

### Add Visual Feedback

```typescript
// Show live indicator
const [liveUpdates, setLiveUpdates] = useState(0);

channel.bind('post-liked', (data) => {
  setLiveUpdates(prev => prev + 1);
  // Show toast: "John liked a post"
  toast.info(`${data.userName} liked a post`);
});

// Display live indicator
<div className="live-indicator">
  🟢 Live · {liveUpdates} updates
</div>
```

### Animate Updates

```typescript
channel.bind('post-liked', (data) => {
  const element = document.getElementById(`post-${data.postId}`);
  element?.classList.add('pulse-animation');
  setTimeout(() => element?.classList.remove('pulse-animation'), 1000);
});
```

---

## ✅ Current Status

**Backend Implementation:**
- ✅ Post like/unlike triggers `post-liked`/`post-unliked`
- ✅ Comment create triggers `comment-created`
- ✅ Comment delete triggers `comment-deleted`
- ✅ Comment like/unlike triggers `comment-liked`/`comment-unliked`
- ✅ Post share triggers `post-shared`
- ✅ Post save/unsave triggers `post-saved`/`post-unsaved`
- ✅ New post triggers `post-created`

**All events include:**
- Updated counts (likeCount, commentCount, shareCount)
- User ID who performed the action
- Timestamp
- Full data payload (for comments, posts, etc.)

**Frontend Ready:**
- Just subscribe to channels
- Bind to events
- Update UI with received data
- No polling, no refresh! 🚀
