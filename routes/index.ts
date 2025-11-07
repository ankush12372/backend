import express from 'express';
import authRoutes from './authRoutes';
import userRoutes from './userRoutes';
import pilotRoutes from '../routes/pilotRoutes';

const app = express();

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/pilot', pilotRoutes);

export default app;

