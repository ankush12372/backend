# Community Module Setup Guide

## 📋 Prerequisites
1. PostgreSQL database running
2. Node.js and npm installed
3. Pusher account (free tier available at https://pusher.com)

## 🔧 Environment Variables

Add these to your `.env` file:

```env
# Existing variables...
DATABASE_URL="postgresql://username:password@localhost:6543/hubpilotdb"
JWT_SECRET="your-jwt-secret"

# Pusher Configuration (Add these new ones)
PUSHER_APP_ID="your-app-id"
PUSHER_KEY="your-pusher-key"
PUSHER_SECRET="your-pusher-secret"
PUSHER_CLUSTER="ap2"
```

## 🗄️ Database Setup

1. **Start your PostgreSQL database**

2. **Run the migration:**
```bash
npx prisma migrate dev --name add_community_categories_and_subcategories
```

3. **Seed the database with default community:**
```bash
npx ts-node prisma/seed.ts
```

This will create:
- Admin user (email: `admin@hubpilot.com`, password: `Admin@123`)
- Default "Hubpilot Community" 
- 11 categories (All, Finance, AI, Stocks, Startup, Crypto, Politics, Investing, Trading, Health, Others)
- Auto-join all pilots to the default community

## 🎯 Community Structure

```
Community (Hubpilot Community - Default)
├── Categories (Top navigation)
│   ├── All
│   ├── Finance
│   ├── AI
│   ├── Stocks
│   ├── Startup
│   ├── Crypto
│   ├── Politics
│   ├── Investing
│   ├── Trading
│   ├── Health
│   └── Others
│
└── Sub-Categories (Tabs under category)
    ├── Discussions
    ├── Lessons
    ├── Calendar
    ├── Members
    ├── Leaderboard
    ├── Events
    └── Rewards
```

### Post Types (Filters within discussions)
- All
- Channels
- Polls
- Event
- Podcast
- 1-1 Session
- Webinar

## 🚀 Real-time Features with Pusher

The following events are broadcast in real-time:

### Post Events
- `post-created` - When a new post is created
- `post-updated` - When a post is edited
- `post-deleted` - When a post is deleted
- `post-liked` - When someone likes a post
- `post-unliked` - When someone unlikes a post

### Comment Events
- `comment-created` - When a new comment is added
- `comment-deleted` - When a comment is deleted
- `comment-liked` - When someone likes a comment
- `comment-unliked` - When someone unlikes a comment

### Channel Naming Convention
- Community posts: `community-{communityId}`
- Category posts: `community-{communityId}-category-{categoryId}`
- Post details: `post-{postId}`

## 📡 API Endpoints

### Create a Post
```http
POST /api/posts
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": "My post content",
  "communityId": "uuid",
  "categoryId": "uuid",  // Optional - Finance, AI, etc.
  "subCategory": "discussions",  // discussions, lessons, events, etc.
  "type": "discussion",  // discussion, poll, event, etc.
  "imageUrls": ["url1", "url2"],  // Optional
  "videoUrl": "url"  // Optional
}
```

### Get Posts
```http
GET /api/posts/community/:communityId?categoryId=xxx&subCategory=discussions&type=discussion&page=1&limit=10
```

### Like a Post
```http
POST /api/posts/:postId/like
Authorization: Bearer <token>
```

### Create Comment
```http
POST /api/posts/:postId/comments
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": "My comment",
  "parentId": "uuid"  // Optional - for replies
}
```

## 🎨 Frontend Integration

### Subscribe to Pusher Events (React Example)

```javascript
import Pusher from 'pusher-js';

// Initialize Pusher
const pusher = new Pusher(process.env.REACT_APP_PUSHER_KEY, {
  cluster: process.env.REACT_APP_PUSHER_CLUSTER,
});

// Subscribe to community posts
const communityChannel = pusher.subscribe(`community-${communityId}`);

// Listen for new posts
communityChannel.bind('post-created', (data) => {
  console.log('New post created:', data.post);
  // Update your UI with the new post
});

// Listen for post likes
communityChannel.bind('post-liked', (data) => {
  console.log('Post liked:', data);
  // Update like count in UI
});

// Subscribe to a specific post for comments
const postChannel = pusher.subscribe(`post-${postId}`);

postChannel.bind('comment-created', (data) => {
  console.log('New comment:', data.comment);
  // Add comment to UI
});
```

## 🔐 Auto-Join Logic for Pilots

When a user registers or updates their role to `pilot`:

1. Check if default community exists
2. Automatically add pilot as a member
3. Increment community member count
4. Return updated membership status

This is handled in the `authController` during signup/login.

## 📝 Notes

- **Default Community**: Only one community can be marked as default (`isDefaultCommunity: true`)
- **Categories**: Categories are optional. User-created communities may not have categories
- **Sub-Categories**: These are enum values, not separate tables
- **Post Types**: Used for filtering within discussions
- **Real-time**: All post and comment actions trigger Pusher events for live updates

## 🧪 Testing

1. **Create a test post:**
```bash
curl -X POST http://localhost:5000/api/posts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Test post",
    "communityId": "YOUR_COMMUNITY_ID",
    "subCategory": "discussions"
  }'
```

2. **Monitor Pusher events** in the Pusher dashboard or your frontend console

## 🐛 Troubleshooting

- **Pusher events not working**: Check your Pusher credentials in `.env`
- **Database errors**: Make sure you ran the migrations
- **Pilots not auto-joining**: Run the seed script again
- **Categories not showing**: Verify seed script completed successfully

## 📚 Additional Resources

- [Pusher Documentation](https://pusher.com/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [API Documentation](./COMMUNITY_API_DOCS.md)
