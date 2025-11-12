# HubPilot Community Module API Documentation

## Overview
This document describes the complete API structure for the HubPilot community module, including communities, posts, comments, events, and 1-1 pilot sessions.

## Base URL
All API endpoints are prefixed with: `/api`

---

## 🏘️ Communities API

### Create Community
**POST** `/api/communities`
- **Auth Required:** Yes
- **Body:**
```json
{
  "name": "Finance Hub",
  "description": "A community for finance enthusiasts",
  "thumbnailUrl": "https://...",
  "coverImageUrl": "https://...",
  "category": "finance",
  "isPublic": true
}
```

### Get All Communities
**GET** `/api/communities?category=finance&search=crypto&page=1&limit=10`
- **Auth Required:** No
- **Query Params:**
  - `category`: Filter by category (finance, ai, stocks, startup, crypto, politics, investing, trading, health, other)
  - `search`: Search in name and description
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 10)

### Get Community by ID
**GET** `/api/communities/:id`
- **Auth Required:** No
- **Returns:** Community details with member count, post count, and user membership status

### Update Community
**PUT** `/api/communities/:id`
- **Auth Required:** Yes (Admin only)
- **Body:** Same as create (partial updates allowed)

### Delete Community
**DELETE** `/api/communities/:id`
- **Auth Required:** Yes (Creator only)

### Join Community
**POST** `/api/communities/:id/join`
- **Auth Required:** Yes

### Leave Community
**POST** `/api/communities/:id/leave`
- **Auth Required:** Yes

### Get Community Members
**GET** `/api/communities/:id/members?page=1&limit=20`
- **Auth Required:** No

---

## 📝 Posts API

### Create Post
**POST** `/api/posts`
- **Auth Required:** Yes
- **Body:**
```json
{
  "content": "This is my post content",
  "communityId": "community-uuid",
  "type": "discussion",
  "imageUrls": ["https://...", "https://..."],
  "videoUrl": "https://..."
}
```
- **Post Types:** discussion, poll, event, lesson, webinar, podcast

### Get Community Posts
**GET** `/api/posts/community/:communityId?page=1&limit=10&type=discussion`
- **Auth Required:** No
- **Query Params:**
  - `type`: Filter by post type
  - `page`: Page number
  - `limit`: Items per page

### Get Post by ID
**GET** `/api/posts/:id`
- **Auth Required:** No

### Update Post
**PUT** `/api/posts/:id`
- **Auth Required:** Yes (Author only)
- **Body:**
```json
{
  "content": "Updated content",
  "imageUrls": [],
  "videoUrl": null
}
```

### Delete Post
**DELETE** `/api/posts/:id`
- **Auth Required:** Yes (Author or community admin/moderator)

### Like/Unlike Post
**POST** `/api/posts/:id/like`
- **Auth Required:** Yes
- **Returns:** `{ liked: true/false }`

---

## 💬 Comments API

### Create Comment
**POST** `/api/posts/:postId/comments`
- **Auth Required:** Yes
- **Body:**
```json
{
  "content": "This is my comment",
  "parentId": "parent-comment-uuid" // Optional, for replies
}
```

### Get Post Comments
**GET** `/api/posts/:postId/comments?page=1&limit=20`
- **Auth Required:** No
- **Returns:** Top-level comments with nested replies

### Delete Comment
**DELETE** `/api/posts/comments/:id`
- **Auth Required:** Yes (Author only)

### Like/Unlike Comment
**POST** `/api/posts/comments/:id/like`
- **Auth Required:** Yes

---

## 📅 Events API

### Create Event
**POST** `/api/events`
- **Auth Required:** Yes
- **Body:**
```json
{
  "title": "Web3 Workshop",
  "description": "Learn about Web3 development",
  "communityId": "community-uuid",
  "eventDate": "2025-12-25",
  "startTime": "3:00 pm",
  "endTime": "5:00 pm",
  "location": "Online",
  "meetingUrl": "https://zoom.us/...",
  "imageUrl": "https://...",
  "isOnline": true
}
```

### Get Community Events
**GET** `/api/events/community/:communityId?page=1&limit=10&upcoming=true`
- **Auth Required:** No
- **Query Params:**
  - `upcoming`: Filter for upcoming events only (true/false)

### Get Event by ID
**GET** `/api/events/:id`
- **Auth Required:** No

### Update Event
**PUT** `/api/events/:id`
- **Auth Required:** Yes (Organizer or community admin)

### Delete Event
**DELETE** `/api/events/:id`
- **Auth Required:** Yes (Organizer or community admin)

### Register for Event
**POST** `/api/events/:id/register`
- **Auth Required:** Yes

### Unregister from Event
**POST** `/api/events/:id/unregister`
- **Auth Required:** Yes

### Get Event Attendees
**GET** `/api/events/:id/attendees?page=1&limit=20`
- **Auth Required:** No

---

## 🎓 1-1 Sessions API (Pilot Sessions)

### Create Pilot Session Offering
**POST** `/api/sessions`
- **Auth Required:** Yes (Pilot role required)
- **Body:**
```json
{
  "title": "UI/UX Design Mentorship",
  "description": "Get personalized guidance on your design projects",
  "duration30Price": 20.00,
  "duration60Price": 35.00,
  "tags": ["Figma", "Adobe XD", "Adobe Illustrator", "Adobe Photoshop"]
}
```

### Get All Pilot Sessions
**GET** `/api/sessions?page=1&limit=10&search=design`
- **Auth Required:** No
- **Query Params:**
  - `search`: Search in title and description
  - `page`: Page number
  - `limit`: Items per page

### Get Session by ID
**GET** `/api/sessions/:id`
- **Auth Required:** No

### Get Sessions by Pilot
**GET** `/api/sessions/pilot/:pilotId`
- **Auth Required:** No

### Update Pilot Session
**PUT** `/api/sessions/:id`
- **Auth Required:** Yes (Session owner)
- **Body:**
```json
{
  "title": "Updated title",
  "duration30Price": 25.00,
  "isActive": true
}
```

### Delete Pilot Session
**DELETE** `/api/sessions/:id`
- **Auth Required:** Yes (Session owner)

### Book a Session
**POST** `/api/sessions/book`
- **Auth Required:** Yes
- **Body:**
```json
{
  "sessionId": "session-uuid",
  "duration": 30,
  "scheduledDate": "2025-12-20T14:00:00Z",
  "notes": "Looking forward to learning about design systems"
}
```
- **Duration:** Must be 30 or 60 minutes

### Get User's Bookings
**GET** `/api/sessions/bookings/user?status=pending`
- **Auth Required:** Yes
- **Query Params:**
  - `status`: Filter by status (pending, confirmed, completed, cancelled)

### Get Pilot's Bookings
**GET** `/api/sessions/bookings/pilot?status=confirmed`
- **Auth Required:** Yes
- **Returns:** All bookings for the pilot's sessions

### Update Booking Status
**PUT** `/api/sessions/bookings/:id`
- **Auth Required:** Yes (Pilot or booking user)
- **Body:**
```json
{
  "status": "confirmed",
  "meetingUrl": "https://meet.google.com/..."
}
```
- **Status Options:** pending, confirmed, completed, cancelled

### Cancel Booking
**POST** `/api/sessions/bookings/:id/cancel`
- **Auth Required:** Yes (Pilot or booking user)

---

## 📊 Database Schema

### Main Models:
1. **Community** - Community information
2. **CommunityMember** - User memberships in communities
3. **Post** - Posts in communities
4. **Comment** - Comments on posts (with nested replies)
5. **PostLike** - Likes on posts
6. **CommentLike** - Likes on comments
7. **Event** - Community events
8. **EventAttendee** - Event registrations
9. **PilotSession** - 1-1 session offerings by pilots
10. **SessionBooking** - Bookings for pilot sessions

### Key Relationships:
- Users can create and join multiple communities
- Communities have many members, posts, and events
- Posts have many comments (nested) and likes
- Events have many attendees
- Pilots can create multiple session offerings
- Users can book multiple sessions

### Enums:
- **CommunityCategory:** finance, ai, stocks, startup, crypto, politics, investing, trading, health, other
- **MemberRole:** admin, moderator, member
- **PostType:** discussion, poll, event, lesson, webinar, podcast
- **AttendeeStatus:** registered, attended, cancelled
- **BookingStatus:** pending, confirmed, completed, cancelled

---

## 🔐 Authentication

All protected endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

The token contains:
- `id`: User ID
- `email`: User email
- `role`: User role (guest, member, pilot, admin, sub_admin)

---

## ✅ Response Format

All responses follow this format:
```json
{
  "status": 200,
  "message": "Success message",
  "data": { ... },
  "error": null
}
```

### HTTP Status Codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found

---

## 🚀 Quick Start Examples

### Creating a Community and Post
```javascript
// 1. Create a community
const community = await fetch('/api/communities', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    name: 'Tech Startup Hub',
    description: 'Community for tech entrepreneurs',
    category: 'startup',
    isPublic: true
  })
});

// 2. Join the community (if not creator)
await fetch(`/api/communities/${communityId}/join`, {
  method: 'POST',
  headers: { 'Authorization': 'Bearer YOUR_TOKEN' }
});

// 3. Create a post
await fetch('/api/posts', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    content: 'Welcome to our community!',
    communityId: communityId,
    type: 'discussion'
  })
});
```

### Booking a 1-1 Session
```javascript
// 1. Find available sessions
const sessions = await fetch('/api/sessions?search=design');

// 2. Book a session
const booking = await fetch('/api/sessions/book', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    sessionId: 'session-uuid',
    duration: 60,
    scheduledDate: '2025-12-20T14:00:00Z',
    notes: 'Need help with my portfolio'
  })
});
```

---

## 📝 Notes

- All dates should be in ISO 8601 format
- Prices are stored as Decimal with 2 decimal places
- Image and video URLs should be pre-uploaded to your file storage
- Pagination defaults to page 1, limit 10
- UUIDs are used for all primary keys except User (which can be Int or UUID)
- Cascade deletes are enabled for most relationships

---

## 🔄 Future Enhancements

Potential features to add:
- Notifications system
- Direct messaging between users
- Community analytics dashboard
- Payment integration for session bookings
- Video/audio upload support
- Search with filters and sorting
- Leaderboard system
- Rewards/points system
