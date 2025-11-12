# Community API Structure

## Overview
There are **two types of communities** in HubPilot:

### 1. Admin Default Community (Hubpilot Community)
- Created by admin with `isDefaultCommunity: true`
- All pilot role users automatically join this community
- Has a 3-level navigation structure:
  - **Level 1: Categories** (Top Navigation) - All, Finance, AI, Stocks, Startup, Crypto, Politics, Investing, Trading, Health, Others
  - **Level 2: SubCategories** (Tabs) - Discussions, Lessons, Calendar, Members, Leaderboard, Events, Rewards
  - **Level 3: Post Types** (Filters) - All, Channels, Polls, Event, Podcast, 1-1 Session, Webinar

### 2. User-Created Communities
- Created by any user
- Has a 2-level navigation structure:
  - **Level 1: SubCategories** (Tabs) - Discussions, Lessons, Calendar, Members, Leaderboard, Events, About, Rewards
  - **Level 2: Post Types** (Filters) - All, Channels, Polls, Event, Podcast, Video, Webinar

---

## API Endpoints

### 1. Get Default Admin Community
**Endpoint:** `GET /api/communities/default`

**Response Structure:**
```json
{
  "status": 200,
  "message": "Default community retrieved successfully",
  "data": {
    "id": "8a2ece3b-bb38-4b33-976f-595fc408538f",
    "name": "Hubpilot Community",
    "description": "The main HubPilot community...",
    "thumbnailUrl": "https://...",
    "coverImageUrl": "https://...",
    "isDefaultCommunity": true,
    "memberCount": 150,
    "createdAt": "2025-11-12T...",
    "creator": {
      "id": "...",
      "fullName": "Admin",
      "avatarUrl": "...",
      "role": "admin"
    },
    "categories": [
      {
        "id": "cat-1",
        "name": "All",
        "slug": "all",
        "icon": "🌐",
        "order": 0
      },
      {
        "id": "cat-2",
        "name": "Finance",
        "slug": "finance",
        "icon": "💰",
        "order": 1
      },
      // ... 9 more categories
    ],
    "_count": {
      "members": 150,
      "posts": 523
    },
    "navigation": {
      "subCategories": [
        { "name": "discussions", "label": "Discussions" },
        { "name": "lessons", "label": "Lessons" },
        { "name": "calendar", "label": "Calendar" },
        { "name": "members", "label": "Members" },
        { "name": "leaderboard", "label": "Leaderboard" },
        { "name": "events", "label": "Events" },
        { "name": "rewards", "label": "Rewards" }
      ],
      "postTypes": [
        { "name": "all", "label": "All" },
        { "name": "channel", "label": "Channels" },
        { "name": "poll", "label": "Polls" },
        { "name": "event", "label": "Event" },
        { "name": "podcast", "label": "Podcast" },
        { "name": "session", "label": "1-1 Session" },
        { "name": "webinar", "label": "Webinar" }
      ]
    }
  }
}
```

### 2. Get Community by ID
**Endpoint:** `GET /api/communities/:id`

**For Admin Community Response:**
Same structure as `/default` endpoint above

**For User-Created Community Response:**
```json
{
  "status": 200,
  "message": "Community retrieved successfully",
  "data": {
    "id": "user-community-id",
    "name": "My Trading Community",
    "description": "A community for traders...",
    "thumbnailUrl": "https://...",
    "coverImageUrl": "https://...",
    "isDefaultCommunity": false,
    "isPublic": true,
    "memberCount": 45,
    "createdAt": "2025-11-12T...",
    "creator": {
      "id": "...",
      "fullName": "John Doe",
      "email": "john@example.com",
      "avatarUrl": "...",
      "role": "pilot",
      "bioText": "..."
    },
    "categories": [],  // Empty for user communities
    "_count": {
      "members": 45,
      "posts": 120,
      "events": 5
    },
    "userMembership": {
      "id": "...",
      "communityId": "...",
      "userId": "...",
      "role": "member",
      "joinedAt": "2025-11-12T..."
    },
    "navigation": {
      "subCategories": [
        { "name": "discussions", "label": "Discussions" },
        { "name": "lessons", "label": "Lessons" },
        { "name": "calendar", "label": "Calendar" },
        { "name": "members", "label": "Members" },
        { "name": "leaderboard", "label": "Leaderboard" },
        { "name": "events", "label": "Events" },
        { "name": "rewards", "label": "Rewards" }
      ],
      "postTypes": [
        { "name": "all", "label": "All" },
        { "name": "channel", "label": "Channels" },
        { "name": "poll", "label": "Polls" },
        { "name": "event", "label": "Event" },
        { "name": "podcast", "label": "Podcast" },
        { "name": "video", "label": "Video" },
        { "name": "webinar", "label": "Webinar" }
      ]
    }
  }
}
```

---

## Frontend Implementation Guide

### For Admin Default Community (Hubpilot Community)

```jsx
// 1. Fetch default community
const { data } = await fetch('/api/communities/default');

// 2. Render Categories (Top Navigation)
<nav className="top-navigation">
  {data.categories.map(category => (
    <button key={category.id} className={category.slug === 'finance' ? 'active' : ''}>
      {category.icon} {category.name}
    </button>
  ))}
</nav>

// 3. Render SubCategories (Tabs)
<nav className="sub-navigation">
  {data.navigation.subCategories.map(subCat => (
    <button key={subCat.name} className={subCat.name === 'discussions' ? 'active' : ''}>
      {subCat.label}
    </button>
  ))}
</nav>

// 4. Render Post Type Filters
<nav className="filter-navigation">
  {data.navigation.postTypes.map(type => (
    <button key={type.name}>
      {type.label}
    </button>
  ))}
  <button className="filter-btn">Filter ⚙️</button>
</nav>

// 5. Fetch posts with filters
const posts = await fetch(
  `/api/posts/community/${communityId}?categoryId=${selectedCategoryId}&subCategory=${selectedSubCategory}&type=${selectedPostType}`
);
```

### For User-Created Community

```jsx
// 1. Fetch community
const { data } = await fetch(`/api/communities/${communityId}`);

// 2. Render SubCategories (Tabs) - No top categories
<nav className="sub-navigation">
  {data.navigation.subCategories.map(subCat => (
    <button key={subCat.name} className={subCat.name === 'discussions' ? 'active' : ''}>
      {subCat.label}
    </button>
  ))}
</nav>

// 3. Render Post Type Filters
<nav className="filter-navigation">
  {data.navigation.postTypes.map(type => (
    <button key={type.name}>
      {type.label}
    </button>
  ))}
  <button className="filter-btn">Filter ⚙️</button>
</nav>

// 4. Fetch posts with filters (no categoryId)
const posts = await fetch(
  `/api/posts/community/${communityId}?subCategory=${selectedSubCategory}&type=${selectedPostType}`
);
```

---

## Database Schema Reference

### Post Model
```prisma
model Post {
  id            String                 @id @default(uuid())
  content       String                 @db.Text
  communityId   String                 // Required
  categoryId    String?                // Optional - only for admin community
  authorId      String
  type          PostType               @default(discussion)
  subCategory   SubCategory            @default(discussions)
  // ... other fields
}
```

### Enums
```prisma
enum PostType {
  discussion
  poll
  event
  lesson
  webinar
  podcast
  video
  session // 1-1 Session
  channel
}

enum SubCategory {
  discussions
  lessons
  calendar
  members
  leaderboard
  events
  rewards
}
```

---

## Key Differences Summary

| Feature | Admin Community | User Community |
|---------|----------------|----------------|
| Top Navigation | 11 Categories | No categories |
| Categories in DB | Yes (CommunityCategory table) | No |
| SubCategories | Same 7 tabs | Same 7 tabs + About |
| Post Types | 7 types (no video) | 7 types (includes video) |
| Posts Query | Filter by categoryId + subCategory + type | Filter by subCategory + type only |
| Auto-join | All pilots | Manual join |
| isDefaultCommunity | true | false |

---

## Performance Optimization

The API is optimized for speed:
- ✅ Uses `select` instead of `include` to fetch only needed fields
- ✅ Returns static navigation arrays (no database counts)
- ✅ Single database query per endpoint
- ✅ No expensive aggregations or joins
- ✅ Response time: ~50-100ms

For real-time post counts in UI, use Pusher events or fetch counts separately when needed.
