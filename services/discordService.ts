import { Client, GatewayIntentBits, ChannelType, Guild, TextChannel, VoiceChannel, NewsChannel, BaseGuildTextChannel, BaseGuildVoiceChannel, Message, REST, Routes, PermissionFlagsBits, PermissionOverwriteOptions, WebhookClient } from "discord.js";
import { pusherService } from "./pusherService";

class DiscordService {
    private applicationId: string;
    private publicKey: string;
    private botToken: string | null = null;
    private client: Client | null = null;
    private isReady: boolean = false;
    private messageListenerSetup: boolean = false;
    private memberJoinListenerSetup: boolean = false;
    private inviteToRoleMap: Map<string, string> = new Map(); // Maps invite codes to role IDs

    constructor() {
        this.applicationId = process.env.DISCORD_APPLICATION_ID || "1443267521884061717";
        this.publicKey = process.env.DISCORD_PUBLIC_KEY || "ec3db7f06fc3204512df0d540d701adbc6541f02131af53f685a1431b43c1e6e";
        this.botToken = process.env.DISCORD_BOT_TOKEN || "MTQ0MzI2NzUyMTg4NDA2MTcxNw.GE-bEn.0ZtDacdZ4RUDy4U1zdAOX-qgJNG5qKYEyzTWQA";
    }

    /**
     * Initialize and connect the Discord client
     */
    private async initializeClient(): Promise<Client> {
        if (!this.botToken) {
            throw new Error("Discord Bot Token is not configured. Please set DISCORD_BOT_TOKEN in environment variables.");
        }

        if (this.client && this.isReady) {
            return this.client;
        }

        // Create new client if needed
        if (!this.client) {
            this.client = new Client({
                intents: [
                    GatewayIntentBits.Guilds,
                    GatewayIntentBits.GuildMessages,
                    GatewayIntentBits.GuildVoiceStates,
                    GatewayIntentBits.MessageContent, // ← REQUIRED

                    // Note: MessageContent intent is required to read message content
                    // Enable it in Discord Developer Portal: https://discord.com/developers/applications
                    // Bot > Privileged Gateway Intents > MESSAGE CONTENT INTENT
                ],
            });

            // Handle client ready event
            this.client.once("ready", () => {
                this.isReady = true;
                console.log(`✅ Discord bot is ready! Logged in as ${this.client?.user?.tag}`);
            });

            // Handle errors
            this.client.on("error", (error) => {
                console.error("Discord client error:", error);
            });

            // Setup message listener for receiving Discord messages
            this.setupMessageListener();
            // Setup member join listener for auto-assigning roles
            this.setupMemberJoinListener();
        }

        // Login if not already logged in
        if (!this.isReady) {
            await this.client.login(this.botToken);
            
            // Wait for client to be ready (max 10 seconds)
            let attempts = 0;
            while (!this.isReady && attempts < 20) {
                await new Promise(resolve => setTimeout(resolve, 500));
                attempts++;
            }

            if (!this.isReady) {
                throw new Error("Discord client failed to initialize within timeout period");
            }
        }

        return this.client;
    }

    /**
     * Get guild (server) by ID
     */
    private async getGuild(guildId: string): Promise<Guild> {
        const client = await this.initializeClient();
        
        try {
            const guild = await client.guilds.fetch(guildId);
            
            if (!guild) {
                throw new Error(`Discord server with ID ${guildId} not found or bot is not in the server`);
            }

            return guild;
        } catch (error: any) {
            if (error.code === 50001 || error.message.includes('Unknown Guild')) {
                throw new Error(`Unknown Guild: The bot is not in the Discord server with ID ${guildId}. Please invite the bot to the server first.`);
            }
            throw error;
        }
    }

    /**
     * Create a text channel in a Discord server
     * @param guildId - Discord Server (Guild) ID
     * @param channelData - Channel creation data
     * @param restrictToChannelOnly - If true, restricts channel access so only this channel is visible to new members
     */
    public async createTextChannel(
        guildId: string,
        channelData: {
            name: string;
            topic?: string;
            parentId?: string; // Category ID
            nsfw?: boolean;
            rateLimitPerUser?: number;
        },
        restrictToChannelOnly: boolean = false
    ) {
        if (!guildId) {
            throw new Error("Discord Guild (Server) ID is required");
        }

        try {
            const guild = await this.getGuild(guildId);

            const channel = await guild.channels.create({
                name: channelData.name,
                type: ChannelType.GuildText,
                topic: channelData.topic,
                parent: channelData.parentId || undefined,
                nsfw: channelData.nsfw || false,
                rateLimitPerUser: channelData.rateLimitPerUser || 0,
            });

            // Set up permission overwrites if channel should be restricted
            if (restrictToChannelOnly && 'permissionOverwrites' in channel) {
                // Deny @everyone role access to this channel
                // This ensures new members won't see it unless they have a specific role
                await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                    ViewChannel: false,
                    SendMessages: false,
                    ReadMessageHistory: false,
                });
            }

            // If restricted, create a role for this channel and grant access
            let channelRole = null;
            if (restrictToChannelOnly && 'permissionOverwrites' in channel) {
                try {
                    // Create a role for this specific channel
                    channelRole = await guild.roles.create({
                        name: `${channelData.name}-access`,
                        mentionable: false,
                        reason: `Role for accessing channel: ${channelData.name}`
                    });

                    // Grant the role access to this channel
                    await channel.permissionOverwrites.edit(channelRole.id, {
                        ViewChannel: true,
                        SendMessages: true,
                        ReadMessageHistory: true,
                    });

                    console.log(`Created role ${channelRole.name} for channel ${channel.name}`);
                } catch (roleError: any) {
                    console.error("Error creating channel role:", roleError.message);
                    // Continue even if role creation fails
                }
            }

            // Convert to API-like format for consistency
            return {
                id: channel.id,
                name: channel.name,
                type: channel.type,
                guild_id: guild.id,
                position: channel.position,
                topic: (channel as TextChannel).topic,
                nsfw: channel.nsfw || false,
                rate_limit_per_user: (channel as TextChannel).rateLimitPerUser,
                parent_id: channel.parentId,
                roleId: channelRole?.id || null,
                roleName: channelRole?.name || null,
                isRestricted: restrictToChannelOnly,
            };
        } catch (error: any) {
            console.error("Error creating Discord text channel:", error.message);
            throw new Error(error.message || "Failed to create Discord text channel");
        }
    }

    /**
     * Create a voice channel in a Discord server
     * @param guildId - Discord Server (Guild) ID
     * @param channelData - Voice channel creation data
     */
    public async createVoiceChannel(
        guildId: string,
        channelData: {
            name: string;
            parentId?: string; // Category ID
            bitrate?: number; // Audio bitrate (8-384)
            userLimit?: number; // Max users (0 = unlimited)
        }
    ) {
        if (!guildId) {
            throw new Error("Discord Guild (Server) ID is required");
        }

        try {
            const guild = await this.getGuild(guildId);

            const channel = await guild.channels.create({
                name: channelData.name,
                type: ChannelType.GuildVoice,
                parent: channelData.parentId || undefined,
                bitrate: channelData.bitrate || 64000,
                userLimit: channelData.userLimit || 0,
            });

            // Convert to API-like format for consistency
            return {
                id: channel.id,
                name: channel.name,
                type: channel.type,
                guild_id: guild.id,
                position: channel.position,
                bitrate: (channel as VoiceChannel).bitrate,
                user_limit: (channel as VoiceChannel).userLimit,
                parent_id: channel.parentId,
            };
        } catch (error: any) {
            console.error("Error creating Discord voice channel:", error.message);
            throw new Error(error.message || "Failed to create Discord voice channel");
        }
    }

    /**
     * 
     * Create an announcement channel in a Discord server
     * @param guildId - Discord Server (Guild) ID
     * @param channelData - Announcement channel creation data
     */
    public async createAnnouncementChannel(
        guildId: string,
        channelData: {
            name: string;
            topic?: string;
            parentId?: string; // Category ID
        }
    ) {
        if (!guildId) {
            throw new Error("Discord Guild (Server) ID is required");
        }

        try {
            const guild = await this.getGuild(guildId);

            const channel = await guild.channels.create({
                name: channelData.name,
                type: ChannelType.GuildAnnouncement,
                topic: channelData.topic,
                parent: channelData.parentId || undefined,
            });

            // Convert to API-like format for consistency
            return {
                id: channel.id,
                name: channel.name,
                type: channel.type,
                guild_id: guild.id,
                position: channel.position,
                topic: (channel as NewsChannel).topic,
                parent_id: channel.parentId,
            };
        } catch (error: any) {
            console.error("Error creating Discord announcement channel:", error.message);
            throw new Error(error.message || "Failed to create Discord announcement channel");
        }
    }
    

    /**
     * Delete a Discord channel
     * @param channelId - Discord Channel ID
     */
    public async deleteChannel(channelId: string) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        try {
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);

            if (!channel) {
                throw new Error(`Channel with ID ${channelId} not found`);
            }

            // Delete the channel
            await channel.delete();

            return { success: true, message: "Channel deleted successfully" };
        } catch (error: any) {
            console.error("Error deleting Discord channel:", error.message);
            throw new Error(error.message || "Failed to delete Discord channel");
        }
    }

    /**
     * Get channel information
     * @param channelId - Discord Channel ID
     */
    public async getChannel(channelId: string) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        try {
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);

            if (!channel) {
                throw new Error(`Channel with ID ${channelId} not found`);
            }

            // Check if channel is a guild-based channel
            const isGuildChannel = 'guild' in channel && channel.guild !== null;
            
            // Convert to API-like format
            return {
                id: channel.id,
                name: isGuildChannel && 'name' in channel ? channel.name : null,
                type: channel.type,
                guild_id: isGuildChannel && 'guildId' in channel ? channel.guildId : null,
            };
        } catch (error: any) {
            console.error("Error fetching Discord channel:", error.message);
            throw new Error(error.message || "Failed to fetch Discord channel");
        }
    }

    /**
     * List all servers (guilds) the bot is in
     */
    public async listGuilds() {
        try {
            const client = await this.initializeClient();
            
            // Fetch all guilds
            const guilds = await client.guilds.fetch();
            
            const guildList = await Promise.all(
                guilds.map(async (guild) => {
                    const fullGuild = await guild.fetch();
                    return {
                        id: fullGuild.id,
                        name: fullGuild.name,
                        memberCount: fullGuild.memberCount,
                        ownerId: fullGuild.ownerId,
                    };
                })
            );

            return guildList;
        } catch (error: any) {
            console.error("Error fetching Discord guilds:", error.message);
            throw new Error(error.message || "Failed to fetch Discord guilds");
        }
    }

    /**
     * List all channels in a Discord server
     * @param guildId - Discord Server (Guild) ID
     */
    public async listChannels(guildId: string) {
        if (!guildId) {
            throw new Error("Discord Guild (Server) ID is required");
        }

        try {
            const guild = await this.getGuild(guildId);
            await guild.channels.fetch(); // Fetch all channels

            const channels = guild.channels.cache
                .filter(channel => 'name' in channel && 'position' in channel)
                .map(channel => ({
                    id: channel.id,
                    name: 'name' in channel ? channel.name : null,
                    type: channel.type,
                    position: 'position' in channel ? channel.position : null,
                    parent_id: 'parentId' in channel ? channel.parentId : null,
                }));

            return channels;
        } catch (error: any) {
            console.error("Error fetching Discord channels:", error.message);
            throw new Error(error.message || "Failed to fetch Discord channels");
        }
    }

    /**
     * Create an invite link for a Discord channel
     * @param channelId - Discord Channel ID
     * @param inviteData - Optional invite settings (maxAge, maxUses, temporary, unique)
     */
    public async createChannelInvite(
        channelId: string,
        inviteData?: {
            maxAge?: number; // Max age in seconds (0 = never expires, default: 86400 = 24 hours)
            maxUses?: number; // Max number of uses (0 = unlimited, default: 0)
            temporary?: boolean; // Whether the invite grants temporary membership (default: false)
            unique?: boolean; // Whether the invite should be unique (default: true)
        }
    ) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        try {
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);

            if (!channel) {
                throw new Error(`Channel with ID ${channelId} not found`);
            }

            // Check if channel is a guild channel (has guild property)
            if (!('guild' in channel) || !channel.guild) {
                throw new Error(`Channel ${channelId} is not a guild channel. Only guild channels support invites.`);
            }

            // Check if channel has createInvite method (more reliable than type checking)
            if (typeof (channel as any).createInvite !== 'function') {
                // Provide helpful error message based on channel type
                const channelTypeName = channel.type === ChannelType.GuildCategory 
                    ? 'category' 
                    : channel.type === ChannelType.GuildForum 
                    ? 'forum' 
                    : `type ${channel.type}`;
                
                throw new Error(
                    `Channel ${channelTypeName} does not support invites. ` +
                    `Only text channels, voice channels, and announcement channels support invites. ` +
                    `Please use a channel created with type "text", "voice", or "announcement".`
                );
            }

            const guild = channel.guild;
            const everyoneRole = guild.roles.everyone;
            
            // Check if channel is already restricted
            const channelPermissions = channel.permissionsFor(everyoneRole);
            const isRestricted = channelPermissions && !channelPermissions.has(PermissionFlagsBits.ViewChannel);

            // If channel is not restricted, restrict it now and create role
            let channelRole = null;
            if (!isRestricted && 'permissionOverwrites' in channel) {
                // Restrict the channel first
                await this.restrictChannelToRole(channelId);
                
                // Find the role we just created
                const roles = await guild.roles.fetch();
                const channelName = 'name' in channel ? channel.name : 'channel';
                channelRole = roles.find(role => 
                    role.name.toLowerCase().includes(channelName.toLowerCase()) && 
                    role.name.toLowerCase().includes('access')
                );
            } else if (isRestricted) {
                // Channel is already restricted, find existing role
                const roles = await guild.roles.fetch();
                const channelName = 'name' in channel ? channel.name : 'channel';
                channelRole = roles.find(role => 
                    role.name.toLowerCase().includes(channelName.toLowerCase()) && 
                    role.name.toLowerCase().includes('access')
                );
            }

            // Create invite with options - use the channel directly since we verified it has createInvite
            const invite = await (channel as any).createInvite({
                maxAge: inviteData?.maxAge ?? 86400, // Default: 24 hours
                maxUses: inviteData?.maxUses ?? 0, // Default: unlimited
                temporary: inviteData?.temporary ?? false,
                unique: inviteData?.unique ?? true,
            });

            // Store invite code to role mapping for auto-assignment
            if (channelRole) {
                this.inviteToRoleMap.set(invite.code, channelRole.id);
                console.log(`Mapped invite ${invite.code} to role ${channelRole.name} (${channelRole.id})`);
            }

            return {
                code: invite.code,
                url: invite.url,
                channelId: invite.channelId,
                guildId: invite.guild?.id || null,
                inviter: invite.inviter ? {
                    id: invite.inviter.id,
                    username: invite.inviter.username,
                    discriminator: invite.inviter.discriminator,
                } : null,
                maxAge: invite.maxAge,
                maxUses: invite.maxUses,
                temporary: invite.temporary,
                createdAt: invite.createdAt,
                expiresAt: invite.expiresAt,
                isRestricted: isRestricted,
                channelRoleId: channelRole?.id || null,
                channelRoleName: channelRole?.name || null,
                note: channelRole 
                    ? `Channel is restricted. Users joining via this invite will automatically receive the "${channelRole.name}" role and can only see this channel.`
                    : isRestricted
                    ? 'This channel is restricted. Users joining via this invite may not have access to this channel.'
                    : 'Channel is public. Users joining via this invite will see all channels they have permission to access.'
            };
        } catch (error: any) {
            console.error("Error creating Discord channel invite:", error.message);
            throw new Error(error.message || "Failed to create Discord channel invite");
        }
    }

    /**
     * Restrict a channel so only specific role can access it
     * This makes the channel invisible to @everyone and only accessible via a specific role
     * @param channelId - Discord Channel ID
     * @param roleName - Optional role name (defaults to "{channel-name}-access")
     * @returns Created role information
     */
    public async restrictChannelToRole(
        channelId: string,
        roleName?: string
    ) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        try {
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);

            if (!channel) {
                throw new Error(`Channel with ID ${channelId} not found`);
            }

            if (!('guild' in channel) || !channel.guild) {
                throw new Error(`Channel ${channelId} is not a guild channel.`);
            }

            if (!('permissionOverwrites' in channel)) {
                throw new Error(`Channel ${channelId} does not support permission overwrites.`);
            }

            const guild = channel.guild;
            const everyoneRole = guild.roles.everyone;
            const channelName = 'name' in channel ? channel.name : 'channel';

            // Deny @everyone access to this channel
            await channel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: false,
                SendMessages: false,
                ReadMessageHistory: false,
            });

            // Create or find role for this channel
            const finalRoleName = roleName || `${channelName}-access`;
            let channelRole = guild.roles.cache.find(role => role.name === finalRoleName);

            if (!channelRole) {
                channelRole = await guild.roles.create({
                    name: finalRoleName,
                    mentionable: false,
                    reason: `Role for accessing restricted channel: ${channelName}`
                });
            }

            // Grant the role access to this channel
            if ('permissionOverwrites' in channel) {
                await channel.permissionOverwrites.edit(channelRole.id, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true,
                });
            }

            return {
                channelId: channel.id,
                channelName: channelName,
                roleId: channelRole.id,
                roleName: channelRole.name,
                message: `Channel "${channelName}" is now restricted. Only users with role "${channelRole.name}" can access it.`
            };
        } catch (error: any) {
            console.error("Error restricting Discord channel:", error.message);
            throw new Error(error.message || "Failed to restrict Discord channel");
        }
    }

    /**
     * Assign a channel-specific role to a user
     * This gives the user access to a restricted channel
     * @param guildId - Discord Guild (Server) ID
     * @param userId - Discord User ID
     * @param roleId - Role ID to assign
     */
    public async assignChannelRoleToUser(
        guildId: string,
        userId: string,
        roleId: string
    ) {
        if (!guildId || !userId || !roleId) {
            throw new Error("Guild ID, User ID, and Role ID are required");
        }

        try {
            const guild = await this.getGuild(guildId);
            const member = await guild.members.fetch(userId);
            const role = await guild.roles.fetch(roleId);

            if (!role) {
                throw new Error(`Role with ID ${roleId} not found`);
            }

            await member.roles.add(role);

            return {
                success: true,
                userId: userId,
                roleId: roleId,
                roleName: role.name,
                message: `Role "${role.name}" assigned to user`
            };
        } catch (error: any) {
            console.error("Error assigning role to user:", error.message);
            throw new Error(error.message || "Failed to assign role to user");
        }
    }

    /**
     * Get messages from a Discord channel using REST API (gets full content without MessageContent intent)
     * @param channelId - Discord Channel ID
     * @param limit - Number of messages to fetch (default: 50, max: 100)
     * @param before - Message ID to get messages before (for pagination)
     * @param after - Message ID to get messages after (for pagination)
     */
    public async getChannelMessages(
        channelId: string,
        limit: number = 50,
        before?: string,
        after?: string
    ) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        if (!this.botToken) {
            throw new Error("Discord Bot Token is required");
        }

        try {
            // Use REST API to fetch messages with full content (doesn't require MessageContent intent)
            const rest = new REST().setToken(this.botToken);
            
            // Validate limit (Discord max is 100)
            const messageLimit = Math.min(Math.max(limit, 1), 100);

            // Build query parameters
            const queryParams = new URLSearchParams();
            queryParams.append('limit', messageLimit.toString());
            if (before) {
                queryParams.append('before', before);
            } else if (after) {
                queryParams.append('after', after);
            }

            // Fetch messages via REST API
            const route = Routes.channelMessages(channelId) as string;
            const messages = await rest.get(
                `${route}?${queryParams.toString()}` as any
            ) as any[];

            // Debug: Log first message to see what we're getting
            if (messages.length > 0) {
                console.log('Sample message from Discord API:', JSON.stringify(messages[0], null, 2));
            }

            // Also get channel info for channel name
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);
            const channelName = channel && 'name' in channel ? channel.name : null;

            // Format messages to API-like format
            const messageArray = messages.map((message: any) => {
                // Check if content exists in the message object
                const content = message.content !== undefined ? message.content : '';
                
                return {
                id: message.id,
                content: content, // Full content from REST API
                author: {
                    id: message.author.id,
                    username: message.author.username,
                    discriminator: message.author.discriminator || '0',
                    avatar: message.author.avatar,
                    bot: message.author.bot || false,
                },
                channelId: message.channel_id,
                guildId: message.guild_id,
                timestamp: message.timestamp ? new Date(message.timestamp).getTime() : null,
                editedTimestamp: message.edited_timestamp ? new Date(message.edited_timestamp).getTime() : null,
                attachments: (message.attachments || []).map((att: any) => ({
                    id: att.id,
                    url: att.url,
                    proxyUrl: att.proxy_url,
                    filename: att.filename,
                    size: att.size,
                    contentType: att.content_type,
                })),
                embeds: (message.embeds || []).map((embed: any) => ({
                    title: embed.title,
                    description: embed.description,
                    url: embed.url,
                    color: embed.color,
                    timestamp: embed.timestamp,
                    fields: embed.fields || [],
                })),
                reactions: (message.reactions || []).map((reaction: any) => ({
                    emoji: reaction.emoji.name || reaction.emoji.id || '',
                    count: reaction.count || 0,
                    me: reaction.me || false,
                })),
                mentions: {
                    users: (message.mentions || []).map((user: any) => ({
                        id: user.id,
                        username: user.username,
                        discriminator: user.discriminator || '0',
                    })),
                    roles: (message.mention_roles || []).map((roleId: string) => ({
                        id: roleId,
                        name: '', // Role name not included in message object
                    })),
                },
                pinned: message.pinned || false,
                type: message.type || 0,
                };
            });

            return {
                messages: messageArray,
                count: messageArray.length,
                channelId: channelId,
                channelName: channelName,
            };
        } catch (error: any) {
            console.error("Error fetching Discord channel messages:", error.message);
            throw new Error(error.message || "Failed to fetch Discord channel messages");
        }
    }

    /**
     * Send a message to a Discord channel
     * @param channelId - Discord Channel ID
     * @param content - Message content
     * @param options - Optional message options (embeds, files, etc.)
     */
    public async sendChannelMessage(
        channelId: string,
        content: string,
        options?: {
            embeds?: any[];
            files?: any[];
            replyTo?: string; // Message ID to reply to
        }
    ) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        if (!content && !options?.embeds && !options?.files) {
            throw new Error("Message content, embeds, or files are required");
        }

        if (!this.botToken) {
            throw new Error("Discord Bot Token is required");
        }

        try {
            // Use REST API to send message
            const rest = new REST().setToken(this.botToken);
            
            const payload: any = {};
            
            if (content) {
                payload.content = content;
            }
            
            if (options?.embeds) {
                payload.embeds = options.embeds;
            }
            
            if (options?.replyTo) {
                payload.message_reference = {
                    message_id: options.replyTo,
                };
            }

            // Send message via REST API
            const message = await rest.post(
                Routes.channelMessages(channelId) as any,
                { body: payload }
            ) as any;

            // Format response
            return {
                id: message.id,
                content: message.content || '',
                author: {
                    id: message.author.id,
                    username: message.author.username,
                    discriminator: message.author.discriminator || '0',
                    avatar: message.author.avatar,
                    bot: message.author.bot || false,
                },
                channelId: message.channel_id,
                guildId: message.guild_id,
                timestamp: message.timestamp ? new Date(message.timestamp).getTime() : null,
                editedTimestamp: message.edited_timestamp ? new Date(message.edited_timestamp).getTime() : null,
                attachments: (message.attachments || []).map((att: any) => ({
                    id: att.id,
                    url: att.url,
                    proxyUrl: att.proxy_url,
                    filename: att.filename,
                    size: att.size,
                    contentType: att.content_type,
                })),
                embeds: message.embeds || [],
                mentions: {
                    users: (message.mentions || []).map((user: any) => ({
                        id: user.id,
                        username: user.username,
                        discriminator: user.discriminator || '0',
                    })),
                    roles: (message.mention_roles || []).map((roleId: string) => ({
                        id: roleId,
                        name: '',
                    })),
                },
                pinned: message.pinned || false,
                type: message.type || 0,
            };
        } catch (error: any) {
            console.error("Error sending Discord channel message:", error.message);
            throw new Error(error.message || "Failed to send Discord channel message");
        }
    }

    /**
     * Create or get a webhook for a channel
     * Webhooks allow sending messages with custom usernames and avatars
     * @param channelId - Discord Channel ID
     * @returns Webhook URL
     */
    public async createOrGetWebhook(channelId: string): Promise<string> {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        try {
            const client = await this.initializeClient();
            const channel = await client.channels.fetch(channelId);

            if (!channel) {
                throw new Error(`Channel with ID ${channelId} not found`);
            }

            if (!('guild' in channel) || !channel.guild) {
                throw new Error(`Channel ${channelId} is not a guild channel.`);
            }

            // Check if channel supports webhooks
            if (!('createWebhook' in channel)) {
                throw new Error(`Channel ${channelId} does not support webhooks.`);
            }

            // Check bot permissions before attempting webhook creation
            const botMember = await channel.guild.members.fetch(client.user!.id);
            const botPermissions = channel.permissionsFor(botMember);
            
            if (!botPermissions?.has(PermissionFlagsBits.ManageWebhooks)) {
                throw new Error(
                    "Bot missing 'Manage Webhooks' permission. " +
                    "Please grant the bot 'Manage Webhooks' permission in the Discord server/channel settings. " +
                    "Server Settings > Integrations > Bots > [Your Bot] > Permissions"
                );
            }

            // Fetch existing webhooks for this channel
            const webhooks = await channel.fetchWebhooks();
            
            // Find existing webhook or create new one
            let webhook = webhooks.find(w => w.name === 'HubPilot Webhook');
            
            if (!webhook) {
                try {
                    webhook = await channel.createWebhook({
                        name: 'HubPilot Webhook',
                        reason: 'Webhook for sending messages with custom usernames'
                    });
                } catch (createError: any) {
                    if (createError.code === 50013 || createError.message?.includes('Missing Permissions')) {
                        throw new Error(
                            "Missing Permissions: Bot needs 'Manage Webhooks' permission. " +
                            "Go to Server Settings > Integrations > Bots > [Your Bot] > Permissions and enable 'Manage Webhooks'."
                        );
                    }
                    throw createError;
                }
            }

            return webhook.url;
        } catch (error: any) {
            console.error("Error creating/getting webhook:", error.message);
            // Provide helpful error message
            if (error.message.includes('Missing Permissions') || error.code === 50013) {
                throw new Error(
                    "Missing Permissions: The bot needs 'Manage Webhooks' permission to send messages with custom usernames. " +
                    "Please grant this permission in Discord: Server Settings > Integrations > Bots > [Your Bot] > Permissions > Enable 'Manage Webhooks'"
                );
            }
            throw new Error(error.message || "Failed to create/get webhook");
        }
    }

    /**
     * Send a message to Discord channel using webhook (allows custom username)
     * @param channelId - Discord Channel ID
     * @param content - Message content
     * @param authorName - Custom username to display (instead of bot name)
     * @param authorAvatar - Optional custom avatar URL
     * @param options - Optional message options (embeds, files, etc.)
     */
    public async sendChannelMessageViaWebhook(
        channelId: string,
        content: string,
        authorName: string,
        authorAvatar?: string,
        options?: {
            embeds?: any[];
            files?: any[];
        }
    ) {
        if (!channelId) {
            throw new Error("Discord Channel ID is required");
        }

        if (!content && !options?.embeds && !options?.files) {
            throw new Error("Message content, embeds, or files are required");
        }

        if (!authorName) {
            throw new Error("Author name is required for webhook messages");
        }

        try {
            // Get or create webhook for this channel
            const webhookUrl = await this.createOrGetWebhook(channelId);
            const webhook = new WebhookClient({ url: webhookUrl });

            // Send message via webhook with custom username
            const message = await webhook.send({
                content: content || undefined,
                username: authorName,
                avatarURL: authorAvatar || undefined,
                embeds: options?.embeds || undefined,
                files: options?.files || undefined,
            });

            // Format response similar to regular message
            return {
                id: message.id,
                content: message.content || '',
                author: {
                    id: message.author?.id || 'webhook',
                    username: authorName,
                    discriminator: '0',
                    avatar: authorAvatar || null,
                    bot: false,
                },
                channelId: channelId,
                guildId: (message as any).guild_id || null,
                timestamp: message.timestamp ? new Date(message.timestamp).getTime() : Date.now(),
                editedTimestamp: null,
                attachments: (message.attachments || []).map((att: any) => ({
                    id: att.id,
                    url: att.url,
                    proxyUrl: att.proxy_url,
                    filename: att.filename,
                    size: att.size,
                    contentType: att.content_type,
                })),
                embeds: message.embeds || [],
                mentions: {
                    users: [],
                    roles: [],
                },
                pinned: false,
                type: 0,
            };
        } catch (error: any) {
            console.error("Error sending Discord channel message via webhook:", error.message);
            throw new Error(error.message || "Failed to send Discord channel message via webhook");
        }
    }

    /**
     * Setup message listener for receiving Discord messages and triggering Pusher events
     */
    private setupMessageListener() {
        if (this.messageListenerSetup || !this.client) {
            return;
        }

        this.messageListenerSetup = true;

        this.client.on("messageCreate", async (message: Message) => {
            try {
                // Ignore bot messages (to avoid infinite loops)
                if (message.author.bot) {
                    return;
                }

                // Only process messages from guild channels (not DMs)
                if (!message.guild || !message.channel) {
                    return;
                }

                // Check if channel is a text-based channel
                if (!message.channel.isTextBased()) {
                    return;
                }

                const channelId = message.channel.id;
                const guildId = message.guild.id;

                // Format message data similar to getChannelMessages response
                const messageData = {
                    id: message.id,
                    content: message.content || '',
                    author: {
                        id: message.author.id,
                        username: message.author.username,
                        discriminator: message.author.discriminator || '0',
                        avatar: message.author.avatar,
                        bot: message.author.bot || false,
                    },
                    channelId: channelId,
                    guildId: guildId,
                    timestamp: message.createdTimestamp,
                    editedTimestamp: message.editedTimestamp || null,
                    attachments: message.attachments.map((att) => ({
                        id: att.id,
                        url: att.url,
                        proxyUrl: att.proxyURL,
                        filename: att.name,
                        size: att.size,
                        contentType: att.contentType,
                    })),
                    embeds: message.embeds.map((embed) => ({
                        title: embed.title,
                        description: embed.description,
                        url: embed.url,
                        color: embed.color,
                        timestamp: embed.timestamp,
                        fields: embed.fields || [],
                    })),
                    reactions: message.reactions.cache.map((reaction) => ({
                        emoji: reaction.emoji.name || reaction.emoji.id || '',
                        count: reaction.count || 0,
                        me: reaction.me || false,
                    })),
                    mentions: {
                        users: message.mentions.users.map((user) => ({
                            id: user.id,
                            username: user.username,
                            discriminator: user.discriminator || '0',
                        })),
                        roles: message.mentions.roles.map((role) => ({
                            id: role.id,
                            name: role.name,
                        })),
                    },
                    pinned: message.pinned || false,
                    type: message.type || 0,
                };

                // Trigger Pusher event for received Discord message
                const pusherChannel = pusherService.getDiscordChannelChannel(channelId);
                await pusherService.trigger(pusherChannel, 'discord-message-received', {
                    message: messageData,
                    channelId: channelId,
                });

                console.log(`Discord message received and Pusher event triggered for channel: ${channelId}`);
            } catch (error: any) {
                console.error('Error handling Discord message and triggering Pusher event:', error);
            }
        });

        console.log('Discord message listener setup complete');
    }

    /**
     * Setup member join listener for auto-assigning channel roles
     */
    private setupMemberJoinListener() {
        if (this.memberJoinListenerSetup || !this.client) {
            return;
        }

        this.memberJoinListenerSetup = true;

        // Track invites before member joins
        const inviteCache = new Map<string, number>();

        this.client.on("guildMemberAdd", async (member) => {
            try {
                const guild = member.guild;
                
                // Fetch all invites to see which one was used
                const invites = await guild.invites.fetch();
                
                // Compare with cached invites to find which one was used
                let usedInvite = null;
                for (const [code, invite] of invites) {
                    const cachedUses = inviteCache.get(code) || 0;
                    if (invite.uses && invite.uses > cachedUses) {
                        usedInvite = invite;
                        inviteCache.set(code, invite.uses);
                        break;
                    }
                }

                // Update cache
                invites.forEach((invite, code) => {
                    inviteCache.set(code, invite.uses || 0);
                });

                // If we found the invite and it's mapped to a role, assign the role
                if (usedInvite && usedInvite.code) {
                    const roleId = this.inviteToRoleMap.get(usedInvite.code);
                    if (roleId) {
                        try {
                            const role = await guild.roles.fetch(roleId);
                            if (role) {
                                await member.roles.add(role);
                                console.log(`Assigned role ${role.name} to ${member.user.tag} via invite ${usedInvite.code}`);
                            }
                        } catch (roleError: any) {
                            console.error(`Error assigning role to member: ${roleError.message}`);
                        }
                    }
                }
            } catch (error: any) {
                console.error('Error handling member join:', error);
            }
        });

        // Initialize invite cache on ready
        this.client.once("ready", async () => {
            try {
                const guilds = await this.client!.guilds.fetch();
                for (const [guildId, oauthGuild] of guilds) {
                    try {
                        const guild = await oauthGuild.fetch();
                        const invites = await guild.invites.fetch();
                        invites.forEach((invite: any, code: string) => {
                            inviteCache.set(code, invite.uses || 0);
                        });
                    } catch (error) {
                        // Ignore errors for individual guilds
                    }
                }
                console.log('Discord invite cache initialized');
            } catch (error) {
                console.error('Error initializing invite cache:', error);
            }
        });

        console.log('Discord member join listener setup complete');
    }

    /**
     * Disconnect the Discord client (cleanup)
     */
    public async disconnect() {
        if (this.client) {
            this.client.destroy();
            this.client = null;
            this.isReady = false;
            this.messageListenerSetup = false;
            this.memberJoinListenerSetup = false;
            this.inviteToRoleMap.clear();
        }
    }
}

export default new DiscordService();