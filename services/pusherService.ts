import Pusher from 'pusher';

// Initialize Pusher
const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID || '',
  key: process.env.PUSHER_KEY || '',
  secret: process.env.PUSHER_SECRET || '',
  cluster: process.env.PUSHER_CLUSTER || 'ap2',
  useTLS: true
});

// Event types for Pusher
export enum PusherEvent {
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
  USER_LEFT = 'user-left',
  // Channel events
  CHANNEL_CREATED = 'channel-created',
  CHANNEL_UPDATED = 'channel-updated',
  CHANNEL_DELETED = 'channel-deleted',
  MEMBER_ADDED = 'member-added',
  MEMBER_REMOVED = 'member-removed',
  MEMBER_ROLE_UPDATED = 'member-role-updated',
  MESSAGE_SENT = 'message-sent',
  MESSAGE_UPDATED = 'message-updated',
  MESSAGE_DELETED = 'message-deleted',
  REACTION_ADDED = 'reaction-added',
  REACTION_REMOVED = 'reaction-removed',
  // Discord channel events
  DISCORD_CHANNEL_CREATED = 'discord-channel-created',
  DISCORD_CHANNEL_UPDATED = 'discord-channel-updated',
  DISCORD_CHANNEL_DELETED = 'discord-channel-deleted',
  DISCORD_MESSAGE_SENT = 'discord-message-sent',
  DISCORD_MESSAGE_RECEIVED = 'discord-message-received'
}

// Trigger a Pusher event
export const triggerPusherEvent = async (
  channel: string,
  event: string,
  data: any
) => {
  try {
    await pusher.trigger(channel, event, data);
    console.log(`Pusher event triggered: ${event} on channel: ${channel}`);
  } catch (error) {
    console.error('Error triggering Pusher event:', error);
  }
};

// Trigger multiple Pusher events at once
export const triggerPusherBatch = async (
  batch: Array<{ channel: string; event: string; data: any }>
) => {
  try {
    await pusher.triggerBatch(batch.map(item => ({
      channel: item.channel,
      name: item.event,
      data: item.data
    })));
    console.log(`Pusher batch events triggered: ${batch.length} events`);
  } catch (error) {
    console.error('Error triggering Pusher batch events:', error);
  }
};

// Channel naming conventions
export const getPostChannel = (communityId: string, categoryId?: string) => {
  // Always use community channel for simplicity
  // Frontend subscribes once and gets all updates
  return `community-${communityId}`;
};

export const getPostDetailChannel = (postId: string) => {
  return `post-${postId}`;
};

export const getChannelChannel = (channelId: string) => {
  return `channel-${channelId}`;
};

export const getCommunityChannelsChannel = (communityId: string) => {
  return `community-${communityId}-channels`;
};

// Discord channel naming conventions
export const getDiscordChannelChannel = (discordChannelId: string) => {
  return `discord-channel-${discordChannelId}`;
};

export const getDiscordChannelsChannel = (userId?: string, communityId?: string) => {
  // If communityId exists, use community channel (matches existing pattern)
  if (communityId) {
    return `community-${communityId}`;
  }
  // Otherwise use user-specific channel
  if (userId) {
    return `discord-channels-${userId}`;
  }
  // Fallback to general channel
  return 'discord-channels';
};

// Pusher service export
export const pusherService = {
  trigger: triggerPusherEvent,
  triggerBatch: triggerPusherBatch,
  getPostChannel,
  getPostDetailChannel,
  getChannelChannel,
  getCommunityChannelsChannel,
  getDiscordChannelChannel,
  getDiscordChannelsChannel,
};

export default pusher;
