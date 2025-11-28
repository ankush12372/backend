import express from 'express';
import authRoutes from './authRoutes';
import userRoutes from './userRoutes';
import pilotRoutes from './pilotRoutes';
import communityRoutes from './communityRoutes';
import postRoutes from './postRoutes';
import sessionRoutes from './sessionRoutes';
import eventRoutes from './eventRoutes';
import lessionRoutes from './lessionRoutes';
import adminRoutes from './adminRoutes';
import channelRoutes from './channelRoutes';
import discordRoutes from './discordRoutes';

const app = express();

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/pilot', pilotRoutes);
app.use('/communities', communityRoutes);
app.use('/posts', postRoutes);
app.use('/sessions', sessionRoutes);
app.use('/events', eventRoutes);
app.use('/lessions',lessionRoutes);
app.use('/admin', adminRoutes);
app.use('/channels', channelRoutes);
app.use('/', discordRoutes); // Discord routes without authentication

export default app;

