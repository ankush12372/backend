# Channel & Chat System Setup Guide

## Overview
This guide will help you set up and test the Discord-like channel and chat system in HubPilot Backend.

---

## 1. Database Setup

### Run Migration
The channel system requires new database tables. Run the migration:

```bash
npx prisma migrate dev --name add_channel_and_chat_system
```

This will create the following tables:
- `channels`: Channel information
- `channel_members`: Channel membership and roles
- `channel_messages`: Chat messages with reactions

### Database Schema

**Channel Table:**
- `id`: UUID (primary key)
- `name`: Channel name (max 100 chars)
- `description`: Optional description
- `emoji`: Optional emoji icon
- `type`: Channel type (text/voice/video/announcement)
- `category`: Group channels by category
- `isPrivate`: Privacy setting
- `communityId`: Optional link to community
- `creatorId`: User who created the channel
- `createdAt`, `updatedAt`: Timestamps

**Channel Member Table:**
- `id`: UUID (primary key)
- `channelId`: Reference to channel
- `userId`: Reference to user
- `role`: Member role (owner/moderator/member)
- `joinedAt`: Join timestamp

**Channel Message Table:**
- `id`: UUID (primary key)
- `content`: Message text
- `channelId`: Reference to channel
- `authorId`: Reference to user
- `attachments`: JSON array of file attachments
- `reactions`: JSON array of emoji reactions
- `isEdited`: Edit flag
- `editedAt`: Edit timestamp
- `createdAt`, `updatedAt`: Timestamps

---

## 2. Environment Variables

Ensure your `.env` file has the required Pusher configuration:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:6543/hubpilotdb

# Pusher (Real-time events)
PUSHER_APP_ID=your_app_id
PUSHER_KEY=your_key
PUSHER_SECRET=your_secret
PUSHER_CLUSTER=ap2
```

---

## 3. API Routes

All channel routes are mounted at `/api/channels`:

### Channel Management
- `POST /api/channels` - Create channel
- `GET /api/channels` - Get all channels (with filters)
- `GET /api/channels/:channelId` - Get channel details
- `PUT /api/channels/:channelId` - Update channel
- `DELETE /api/channels/:channelId` - Delete channel

### Member Management
- `POST /api/channels/:channelId/members` - Add member
- `DELETE /api/channels/:channelId/members/:memberId` - Remove member
- `PUT /api/channels/:channelId/members/:memberId/role` - Update member role

### Messaging
- `POST /api/channels/:channelId/messages` - Send message
- `GET /api/channels/:channelId/messages` - Get messages (paginated)
- `PUT /api/channels/:channelId/messages/:messageId` - Update message
- `DELETE /api/channels/:channelId/messages/:messageId` - Delete message

### Reactions
- `POST /api/channels/:channelId/messages/:messageId/reactions` - Add reaction
- `DELETE /api/channels/:channelId/messages/:messageId/reactions` - Remove reaction

---

## 4. Testing the System

### Step 1: Create a Channel

```bash
curl -X POST http://localhost:5000/api/channels \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "welcome",
    "description": "Welcome to the community!",
    "emoji": "👋",
    "type": "text",
    "category": "General",
    "isPrivate": false,
    "communityId": "YOUR_COMMUNITY_ID"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Channel created successfully",
  "data": {
    "id": "channel-uuid",
    "name": "welcome",
    "creator": { /* user object */ },
    "_count": { "members": 1, "messages": 0 }
  }
}
```

### Step 2: Add Members

```bash
curl -X POST http://localhost:5000/api/channels/CHANNEL_ID/members \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "USER_ID_TO_ADD",
    "role": "member"
  }'
```

### Step 3: Send a Message

```bash
curl -X POST http://localhost:5000/api/channels/CHANNEL_ID/messages \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Hello everyone! Welcome to the channel! 👋"
  }'
```

### Step 4: Get Messages

```bash
curl -X GET "http://localhost:5000/api/channels/CHANNEL_ID/messages?page=1&limit=50" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Step 5: Add Reaction

```bash
curl -X POST http://localhost:5000/api/channels/CHANNEL_ID/messages/MESSAGE_ID/reactions \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "emoji": "👍"
  }'
```

---

## 5. Real-time Integration (Pusher)

### Frontend Setup

```javascript
import Pusher from 'pusher-js';

// Initialize Pusher
const pusher = new Pusher('YOUR_PUSHER_KEY', {
  cluster: 'ap2',
  forceTLS: true
});

// Subscribe to channel events
const channel = pusher.subscribe('channel-{channelId}');

// Listen for new messages
channel.bind('message-sent', (data) => {
  console.log('New message:', data.message);
  // Update UI with new message
  addMessageToUI(data.message);
});

// Listen for message updates
channel.bind('message-updated', (data) => {
  console.log('Message updated:', data.message);
  updateMessageInUI(data.message);
});

// Listen for message deletions
channel.bind('message-deleted', (data) => {
  console.log('Message deleted:', data.messageId);
  removeMessageFromUI(data.messageId);
});

// Listen for reactions
channel.bind('reaction-added', (data) => {
  console.log('Reaction added:', data);
  updateReactionsInUI(data.messageId, data.emoji, data.userId);
});

channel.bind('reaction-removed', (data) => {
  console.log('Reaction removed:', data);
  removeReactionFromUI(data.messageId, data.emoji, data.userId);
});

// Listen for member events
channel.bind('member-added', (data) => {
  console.log('Member added:', data.member);
  addMemberToUI(data.member);
});

channel.bind('member-removed', (data) => {
  console.log('Member removed:', data.userId);
  removeMemberFromUI(data.userId);
});
```

### Community-level Channel Events

```javascript
// Subscribe to community channels list
const communityChannel = pusher.subscribe('community-{communityId}');

communityChannel.bind('channel-created', (data) => {
  console.log('New channel created:', data.channel);
  addChannelToList(data.channel);
});

communityChannel.bind('channel-deleted', (data) => {
  console.log('Channel deleted:', data.channelId);
  removeChannelFromList(data.channelId);
});
```

---

## 6. Permission System

### Channel Roles
- **Owner**: Full control, created the channel
- **Moderator**: Can manage members and messages
- **Member**: Can send messages and reactions

### Permission Matrix

| Action | Owner | Moderator | Member |
|--------|-------|-----------|--------|
| Send message | ✅ | ✅ | ✅ |
| Edit own message | ✅ | ✅ | ✅ |
| Delete own message | ✅ | ✅ | ✅ |
| Delete any message | ✅ | ✅ | ❌ |
| Add reaction | ✅ | ✅ | ✅ |
| Add member | ✅ | ✅ | ❌ |
| Remove member | ✅ | ✅ | ❌ |
| Update member role | ✅ | ❌ | ❌ |
| Update channel | ✅ | ✅ | ❌ |
| Delete channel | ✅ | ❌ | ❌ |

---

## 7. Message Attachments

Attachments are stored as JSON arrays. Example:

```json
{
  "attachments": [
    {
      "url": "https://s3.amazonaws.com/bucket/file.png",
      "type": "image",
      "name": "screenshot.png",
      "size": 245678
    }
  ]
}
```

### Uploading Files

1. Upload file to S3 first using existing `S3Service`
2. Get the uploaded file URL
3. Send message with attachment URL

```javascript
// Upload file
const fileUrl = await S3Service.uploadFile(file, 'channel-attachments');

// Send message with attachment
await fetch('/api/channels/{channelId}/messages', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    content: 'Check out this image!',
    attachments: [
      {
        url: fileUrl,
        type: 'image',
        name: file.name,
        size: file.size
      }
    ]
  })
});
```

---

## 8. Message Reactions

Reactions are stored as JSON arrays with emoji and user IDs:

```json
{
  "reactions": [
    {
      "emoji": "👍",
      "userIds": ["user-id-1", "user-id-2", "user-id-3"]
    },
    {
      "emoji": "❤️",
      "userIds": ["user-id-4"]
    }
  ]
}
```

### Frontend Display

```javascript
function displayReactions(reactions) {
  return reactions.map(reaction => (
    `<button class="reaction">
      ${reaction.emoji} ${reaction.userIds.length}
    </button>`
  ));
}
```

---

## 9. Private Channels

Private channels require explicit membership:

1. Create private channel: `isPrivate: true`
2. Add members explicitly via the add member endpoint
3. Only members can:
   - View the channel
   - Send messages
   - See message history

### Example

```javascript
// Create private channel
const channel = await createChannel({
  name: "private-discussion",
  isPrivate: true
});

// Add specific members
await addMember(channel.id, user1.id, "member");
await addMember(channel.id, user2.id, "moderator");
```

---

## 10. Channel Categories

Group channels by category for better organization:

```javascript
const channels = [
  { name: "welcome", category: "General", emoji: "👋" },
  { name: "announcements", category: "General", emoji: "📢" },
  { name: "finance-chat", category: "Finance", emoji: "💰" },
  { name: "stock-tips", category: "Finance", emoji: "📈" },
  { name: "ai-discussion", category: "Technology", emoji: "🤖" },
  { name: "dev-help", category: "Technology", emoji: "💻" }
];
```

### Frontend Display

```javascript
// Group channels by category
const groupedChannels = channels.reduce((acc, channel) => {
  const category = channel.category || "Uncategorized";
  if (!acc[category]) acc[category] = [];
  acc[category].push(channel);
  return acc;
}, {});

// Display
Object.entries(groupedChannels).forEach(([category, channels]) => {
  console.log(`${category}:`);
  channels.forEach(ch => console.log(`  ${ch.emoji} ${ch.name}`));
});
```

---

## 11. Discord Integration (Future)

The current structure is ready for Discord integration:

### Planned Features
1. **OAuth Login**: Sign in with Discord
2. **Server Sync**: Import Discord servers as communities
3. **Channel Sync**: Import Discord channels
4. **Message Bridge**: Sync messages between platforms
5. **Voice/Video**: Use Discord voice channels

### Integration Points
- `type` field supports `voice` and `video` channels
- Channel structure matches Discord's model
- Member roles align with Discord's permission system

---

## 12. Troubleshooting

### Database Connection Issues

If you get "Can't reach database server" error:

1. Check if PostgreSQL is running
2. Verify DATABASE_URL in .env
3. For Neon.tech databases, ensure connection string is correct
4. Test connection: `npx prisma db pull`

### Migration Issues

If migration fails:

```bash
# Reset database (development only)
npx prisma migrate reset

# Create migration
npx prisma migrate dev --name add_channel_and_chat_system

# Generate Prisma client
npx prisma generate
```

### Pusher Not Working

1. Verify Pusher credentials in .env
2. Check Pusher dashboard for errors
3. Ensure correct cluster (ap2)
4. Test with Pusher console debugger

### TypeScript Errors

If you see import errors:

```bash
# Regenerate Prisma client
npx prisma generate

# Rebuild TypeScript
npm run build
```

---

## 13. Performance Optimization

### Message Pagination
- Default: 50 messages per page
- Adjust based on needs: `?page=1&limit=100`
- Load older messages as user scrolls

### Pusher Optimization
- Subscribe only to active channels
- Unsubscribe when leaving channel
- Use presence channels for online status

### Database Indexing
All critical fields are indexed:
- `channelId` in messages
- `authorId` in messages
- `createdAt` for message ordering
- Composite indexes for member lookup

---

## 14. Security Considerations

1. **Authentication**: All endpoints require valid JWT token
2. **Authorization**: Role-based permissions enforced
3. **Private Channels**: Membership verification on every request
4. **Message Validation**: Content length limits and sanitization
5. **Rate Limiting**: Consider adding rate limits for message sending
6. **File Uploads**: Validate file types and sizes

---

## 15. Next Steps

1. Run the migration to create database tables
2. Test channel creation via API
3. Integrate Pusher in frontend
4. Build channel UI components
5. Add file upload support for attachments
6. Implement typing indicators
7. Add message threading
8. Plan Discord integration

---

For detailed API documentation, see `CHANNEL_API_DOCUMENTATION.md`
