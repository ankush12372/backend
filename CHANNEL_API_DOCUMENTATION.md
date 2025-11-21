# Channel & Chat API Documentation

## Overview
The Channel & Chat system provides Discord-like functionality for real-time communication within the HubPilot platform. Channels can be created within communities or as standalone spaces, with support for text, voice, and video channels.

## Base URL
```
/api/channels
```

## Authentication
All endpoints require JWT authentication via the `Authorization` header:
```
Authorization: Bearer <token>
```

---

## Channel Management

### 1. Create Channel
**POST** `/`

Create a new channel with customizable settings.

**Request Body:**
```json
{
  "name": "welcome",
  "description": "Welcome to the community!",
  "emoji": "👋",
  "type": "text",
  "category": "General",
  "isPrivate": false,
  "communityId": "uuid-here"
}
```

**Fields:**
- `name` (required): Channel name (max 100 chars)
- `description` (optional): Channel description
- `emoji` (optional): Channel emoji (max 20 chars)
- `type` (optional): Channel type - `text`, `voice`, `video`, `announcement` (default: `text`)
- `category` (optional): Group channels by category (max 100 chars)
- `isPrivate` (optional): Private channels require membership (default: `false`)
- `communityId` (optional): Link to a community

**Response (201):**
```json
{
  "success": true,
  "message": "Channel created successfully",
  "data": {
    "id": "uuid",
    "name": "welcome",
    "description": "Welcome to the community!",
    "emoji": "👋",
    "type": "text",
    "category": "General",
    "isPrivate": false,
    "communityId": "uuid",
    "creatorId": "uuid",
    "createdAt": "2024-01-20T10:00:00.000Z",
    "updatedAt": "2024-01-20T10:00:00.000Z",
    "creator": {
      "id": "uuid",
      "fullName": "John Doe",
      "email": "john@example.com",
      "avatarUrl": "https://..."
    },
    "community": {
      "id": "uuid",
      "name": "HubPilot Community"
    },
    "_count": {
      "members": 1,
      "messages": 0
    }
  }
}
```

**Pusher Event:**
- Channel: `community-{communityId}`
- Event: `channel-created`
- Data: Channel object

---

### 2. Get Channels
**GET** `/`

Retrieve all channels with optional filtering.

**Query Parameters:**
- `communityId` (optional): Filter by community
- `category` (optional): Filter by category
- `type` (optional): Filter by type (`text`, `voice`, `video`, `announcement`)
- `isPrivate` (optional): Filter by privacy (`true` or `false`)

**Example:**
```
GET /api/channels?communityId=uuid&type=text&category=General
```

**Response (200):**
```json
{
  "success": true,
  "message": "Channels retrieved successfully",
  "data": [
    {
      "id": "uuid",
      "name": "welcome",
      "description": "Welcome to the community!",
      "emoji": "👋",
      "type": "text",
      "category": "General",
      "isPrivate": false,
      "creator": { /* user object */ },
      "community": { /* community object */ },
      "_count": {
        "members": 10,
        "messages": 125
      }
    }
  ]
}
```

---

### 3. Get Channel by ID
**GET** `/:channelId`

Get detailed information about a specific channel including members.

**Response (200):**
```json
{
  "success": true,
  "message": "Channel retrieved successfully",
  "data": {
    "id": "uuid",
    "name": "welcome",
    "description": "Welcome to the community!",
    "emoji": "👋",
    "type": "text",
    "category": "General",
    "isPrivate": false,
    "creator": { /* user object */ },
    "community": { /* community object */ },
    "members": [
      {
        "id": "uuid",
        "role": "owner",
        "joinedAt": "2024-01-20T10:00:00.000Z",
        "user": {
          "id": "uuid",
          "fullName": "John Doe",
          "email": "john@example.com",
          "avatarUrl": "https://..."
        }
      }
    ],
    "_count": {
      "messages": 125
    }
  }
}
```

---

### 4. Update Channel
**PUT** `/:channelId`

Update channel details. Requires owner or moderator role.

**Request Body:**
```json
{
  "name": "general-chat",
  "description": "Updated description",
  "emoji": "💬",
  "type": "text",
  "category": "Community",
  "isPrivate": true
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Channel updated successfully",
  "data": { /* updated channel object */ }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `channel-updated`
- Data: Updated channel object

---

### 5. Delete Channel
**DELETE** `/:channelId`

Delete a channel. Only channel owner can delete.

**Response (200):**
```json
{
  "success": true,
  "message": "Channel deleted successfully",
  "data": null
}
```

**Pusher Event:**
- Channel: `community-{communityId}`
- Event: `channel-deleted`
- Data: `{ channelId: "uuid" }`

---

## Member Management

### 6. Add Member
**POST** `/:channelId/members`

Add a user to the channel. Requires owner or moderator role.

**Request Body:**
```json
{
  "userId": "uuid",
  "role": "member"
}
```

**Roles:**
- `owner`: Full control over channel
- `moderator`: Can manage members and messages
- `member`: Can send messages

**Response (201):**
```json
{
  "success": true,
  "message": "Member added successfully",
  "data": {
    "id": "uuid",
    "channelId": "uuid",
    "userId": "uuid",
    "role": "member",
    "joinedAt": "2024-01-20T10:00:00.000Z",
    "user": {
      "id": "uuid",
      "fullName": "Jane Smith",
      "email": "jane@example.com",
      "avatarUrl": "https://..."
    }
  }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `member-added`
- Data: Member object

---

### 7. Remove Member
**DELETE** `/:channelId/members/:memberId`

Remove a member from the channel. Requires owner or moderator role. Cannot remove owner.

**Response (200):**
```json
{
  "success": true,
  "message": "Member removed successfully",
  "data": null
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `member-removed`
- Data: `{ userId: "uuid" }`

---

### 8. Update Member Role
**PUT** `/:channelId/members/:memberId/role`

Update a member's role. Only owner can update roles. Cannot change owner's role.

**Request Body:**
```json
{
  "role": "moderator"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Member role updated successfully",
  "data": { /* updated member object */ }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `member-role-updated`
- Data: Updated member object

---

## Messaging

### 9. Send Message
**POST** `/:channelId/messages`

Send a message to the channel. Must be a member.

**Request Body:**
```json
{
  "content": "Hello everyone!",
  "attachments": [
    {
      "url": "https://...",
      "type": "image",
      "name": "screenshot.png"
    }
  ]
}
```

**Fields:**
- `content` (required if no attachments): Message text
- `attachments` (optional): Array of file objects

**Response (201):**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "id": "uuid",
    "content": "Hello everyone!",
    "channelId": "uuid",
    "authorId": "uuid",
    "attachments": [ /* attachment objects */ ],
    "reactions": null,
    "isEdited": false,
    "editedAt": null,
    "createdAt": "2024-01-20T10:00:00.000Z",
    "updatedAt": "2024-01-20T10:00:00.000Z",
    "author": {
      "id": "uuid",
      "fullName": "John Doe",
      "email": "john@example.com",
      "avatarUrl": "https://..."
    }
  }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `message-sent`
- Data: Message object

---

### 10. Get Messages
**GET** `/:channelId/messages`

Get messages from a channel with pagination. Must be a member.

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Messages per page (default: 50)

**Example:**
```
GET /api/channels/uuid/messages?page=1&limit=50
```

**Response (200):**
```json
{
  "success": true,
  "message": "Messages retrieved successfully",
  "data": {
    "messages": [
      {
        "id": "uuid",
        "content": "Hello everyone!",
        "channelId": "uuid",
        "authorId": "uuid",
        "attachments": null,
        "reactions": [
          {
            "emoji": "👍",
            "userIds": ["uuid1", "uuid2"]
          }
        ],
        "isEdited": false,
        "editedAt": null,
        "createdAt": "2024-01-20T10:00:00.000Z",
        "author": { /* user object */ }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 125,
      "totalPages": 3
    }
  }
}
```

---

### 11. Update Message
**PUT** `/:channelId/messages/:messageId`

Update your own message content.

**Request Body:**
```json
{
  "content": "Hello everyone! (edited)"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Message updated successfully",
  "data": {
    "id": "uuid",
    "content": "Hello everyone! (edited)",
    "isEdited": true,
    "editedAt": "2024-01-20T10:30:00.000Z",
    /* ... other fields */
  }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `message-updated`
- Data: Updated message object

---

### 12. Delete Message
**DELETE** `/:channelId/messages/:messageId`

Delete a message. Can delete own messages or any message if moderator/owner.

**Response (200):**
```json
{
  "success": true,
  "message": "Message deleted successfully",
  "data": null
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `message-deleted`
- Data: `{ messageId: "uuid" }`

---

## Reactions

### 13. Add Reaction
**POST** `/:channelId/messages/:messageId/reactions`

Add an emoji reaction to a message. Must be a member.

**Request Body:**
```json
{
  "emoji": "👍"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Reaction added successfully",
  "data": { /* message object with updated reactions */ }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `reaction-added`
- Data: `{ messageId: "uuid", emoji: "👍", userId: "uuid" }`

---

### 14. Remove Reaction
**DELETE** `/:channelId/messages/:messageId/reactions`

Remove your emoji reaction from a message.

**Request Body:**
```json
{
  "emoji": "👍"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Reaction removed successfully",
  "data": { /* message object with updated reactions */ }
}
```

**Pusher Event:**
- Channel: `channel-{channelId}`
- Event: `reaction-removed`
- Data: `{ messageId: "uuid", emoji: "👍", userId: "uuid" }`

---

## Real-time Events (Pusher)

### Channel Subscriptions

**Community Channels:**
```javascript
const communityChannel = pusher.subscribe('community-{communityId}');
communityChannel.bind('channel-created', (data) => {
  console.log('New channel created:', data.channel);
});
communityChannel.bind('channel-deleted', (data) => {
  console.log('Channel deleted:', data.channelId);
});
```

**Specific Channel:**
```javascript
const channel = pusher.subscribe('channel-{channelId}');

// Channel updates
channel.bind('channel-updated', (data) => {
  console.log('Channel updated:', data.channel);
});

// Member events
channel.bind('member-added', (data) => {
  console.log('Member added:', data.member);
});
channel.bind('member-removed', (data) => {
  console.log('Member removed:', data.userId);
});
channel.bind('member-role-updated', (data) => {
  console.log('Member role updated:', data.member);
});

// Message events
channel.bind('message-sent', (data) => {
  console.log('New message:', data.message);
});
channel.bind('message-updated', (data) => {
  console.log('Message updated:', data.message);
});
channel.bind('message-deleted', (data) => {
  console.log('Message deleted:', data.messageId);
});

// Reaction events
channel.bind('reaction-added', (data) => {
  console.log('Reaction added:', data);
});
channel.bind('reaction-removed', (data) => {
  console.log('Reaction removed:', data);
});
```

---

## Error Responses

All endpoints return error responses in this format:

```json
{
  "success": false,
  "message": "Error message here",
  "data": null
}
```

**Common HTTP Status Codes:**
- `400` - Bad Request (missing or invalid parameters)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found (resource doesn't exist)
- `500` - Internal Server Error

---

## Channel Types

- **text**: Standard text channels for messaging
- **voice**: Voice channels (requires Discord/WebRTC integration)
- **video**: Video channels (requires Discord/WebRTC integration)
- **announcement**: Read-only channels for announcements (only moderators/owners can post)

---

## Member Roles

- **owner**: Full control - can delete channel, manage all members, update channel settings
- **moderator**: Can manage members (add/remove), delete any messages, send messages
- **member**: Can send messages, add reactions, delete own messages

---

## Best Practices

1. **Real-time Updates**: Always subscribe to Pusher channels for real-time updates
2. **Pagination**: Use pagination for message history to avoid large payloads
3. **Member Verification**: Check member status before allowing actions
4. **Private Channels**: Verify membership for private channels on frontend
5. **Reactions**: Store reactions as JSON array with emoji and user IDs
6. **Attachments**: Upload files to S3 first, then include URLs in message
7. **Discord Integration**: Structure is ready for future Discord API integration

---

## Future Enhancements

- Discord OAuth integration
- Voice/video channel support via WebRTC
- Message threading
- Channel categories management
- Rich message formatting (markdown)
- File upload directly via channel messages
- Message search
- Pinned messages
- User presence indicators (online/offline)
- Typing indicators
- Read receipts
