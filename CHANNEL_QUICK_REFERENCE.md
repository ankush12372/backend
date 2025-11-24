# Channel & Chat System - Quick Reference

## 🚀 Quick Start

### 1. Run Migration (Required First!)
```bash
npx prisma migrate dev --name add_channel_and_chat_system
npx prisma generate
```

### 2. Restart Your Server
```bash
npm run dev
```

---

## 📁 New Files Created

| File | Purpose |
|------|---------|
| `controllers/channelController.ts` | All channel/chat logic (1000+ lines) |
| `routes/channelRoutes.ts` | Channel API endpoints |
| `CHANNEL_API_DOCUMENTATION.md` | Complete API docs |
| `CHANNEL_SETUP_GUIDE.md` | Setup instructions |
| `CHANNEL_IMPLEMENTATION_SUMMARY.md` | Implementation overview |

---

## 🗄️ Database Tables

```
channels (13 columns)
├── id, name, description, emoji
├── type (text/voice/video/announcement)
├── category, isPrivate
├── communityId, creatorId
└── createdAt, updatedAt

channel_members (5 columns)
├── id, channelId, userId
├── role (owner/moderator/member)
└── joinedAt

channel_messages (9 columns)
├── id, content, channelId, authorId
├── attachments (JSON), reactions (JSON)
├── isEdited, editedAt
└── createdAt, updatedAt
```

---

## 🔌 API Endpoints (14 Total)

### Base: `/api/channels`

**Channels:**
- `POST /` - Create
- `GET /` - List (with filters)
- `GET /:id` - Get details
- `PUT /:id` - Update
- `DELETE /:id` - Delete

**Members:**
- `POST /:id/members` - Add
- `DELETE /:id/members/:memberId` - Remove
- `PUT /:id/members/:memberId/role` - Update role

**Messages:**
- `POST /:id/messages` - Send
- `GET /:id/messages` - Get (paginated)
- `PUT /:id/messages/:msgId` - Update
- `DELETE /:id/messages/:msgId` - Delete

**Reactions:**
- `POST /:id/messages/:msgId/reactions` - Add
- `DELETE /:id/messages/:msgId/reactions` - Remove

---

## 🧪 Quick Test

### 1. Create a Channel
```bash
curl -X POST http://localhost:5000/api/channels \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "general",
    "emoji": "💬",
    "type": "text",
    "category": "General"
  }'
```

### 2. Send a Message
```bash
curl -X POST http://localhost:5000/api/channels/CHANNEL_ID/messages \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello world! 👋"}'
```

### 3. Get Messages
```bash
curl http://localhost:5000/api/channels/CHANNEL_ID/messages \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 📡 Pusher Events

### Subscribe to Channel
```javascript
const channel = pusher.subscribe('channel-{channelId}');
```

### Event Types
```javascript
// Messages
channel.bind('message-sent', data => { /* ... */ });
channel.bind('message-updated', data => { /* ... */ });
channel.bind('message-deleted', data => { /* ... */ });

// Reactions
channel.bind('reaction-added', data => { /* ... */ });
channel.bind('reaction-removed', data => { /* ... */ });

// Members
channel.bind('member-added', data => { /* ... */ });
channel.bind('member-removed', data => { /* ... */ });

// Channel
channel.bind('channel-updated', data => { /* ... */ });
```

---

## 🔐 Permissions

| Action | Owner | Moderator | Member |
|--------|:-----:|:---------:|:------:|
| Send message | ✅ | ✅ | ✅ |
| Edit own message | ✅ | ✅ | ✅ |
| Delete any message | ✅ | ✅ | ❌ |
| Add/remove members | ✅ | ✅ | ❌ |
| Update roles | ✅ | ❌ | ❌ |
| Delete channel | ✅ | ❌ | ❌ |

---

## 📊 Message Structure

```typescript
{
  id: "uuid",
  content: "Hello!",
  attachments: [
    { url: "...", type: "image", name: "pic.png" }
  ],
  reactions: [
    { emoji: "👍", userIds: ["uuid1", "uuid2"] }
  ],
  isEdited: false,
  author: { fullName: "John", avatarUrl: "..." },
  createdAt: "2024-01-20T10:00:00Z"
}
```

---

## 🎨 Channel Types

- `text` - Standard chat
- `voice` - Voice channel (future: Discord/WebRTC)
- `video` - Video channel (future: Discord/WebRTC)
- `announcement` - Mods/owners only

---

## 🔧 Troubleshooting

### Migration Error
```bash
# If migration fails, check database connection
npx prisma db pull

# Try again
npx prisma migrate dev
```

### TypeScript Errors
```bash
# Regenerate Prisma client
npx prisma generate

# Restart TS server in VS Code
Cmd+Shift+P → TypeScript: Restart TS Server
```

### Pusher Not Working
- Verify `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET` in `.env`
- Check cluster is `ap2`
- Test in Pusher console dashboard

---

## 💡 Pro Tips

1. **Categories**: Group channels by category
   ```json
   { "category": "General" }   // 💬 general, 📢 announcements
   { "category": "Finance" }   // 💰 finance-chat, 📈 stock-tips
   ```

2. **Private Channels**: Set `isPrivate: true` and manually add members

3. **Reactions**: Store as `{emoji: "👍", userIds: ["id1", "id2"]}`

4. **Attachments**: Upload to S3 first, then add URL to message

5. **Pagination**: Default 50 messages, adjust with `?limit=100`

---

## 📚 Documentation Files

| File | What's Inside |
|------|---------------|
| `CHANNEL_API_DOCUMENTATION.md` | Full API reference, examples, Pusher guide |
| `CHANNEL_SETUP_GUIDE.md` | Step-by-step setup, testing, troubleshooting |
| `CHANNEL_IMPLEMENTATION_SUMMARY.md` | Complete overview, features, next steps |

---

## ✅ Checklist

- [ ] Run migration: `npx prisma migrate dev`
- [ ] Generate Prisma client: `npx prisma generate`
- [ ] Restart server
- [ ] Test create channel endpoint
- [ ] Test send message endpoint
- [ ] Test Pusher events in frontend
- [ ] Test permissions (owner/moderator/member)
- [ ] Test reactions
- [ ] Test private channels
- [ ] Read full API documentation

---

## 🎯 Next Steps

1. **Integrate Frontend**
   - Subscribe to Pusher channels
   - Build channel list UI
   - Build chat interface
   - Add reaction buttons

2. **Add Features**
   - File upload for message attachments
   - Typing indicators
   - Read receipts
   - Message threading
   - User presence (online/offline)

3. **Discord Integration** (Future)
   - OAuth login
   - Import Discord servers
   - Sync messages
   - Voice/video support

---

## 🆘 Need Help?

1. Check API docs: `CHANNEL_API_DOCUMENTATION.md`
2. Check setup guide: `CHANNEL_SETUP_GUIDE.md`
3. Verify all environment variables are set
4. Ensure database is running and connected
5. Check Pusher dashboard for errors

---

**Status**: ✅ Complete - Ready to test after migration!

**Important**: Run `npx prisma migrate dev` before using the system.
