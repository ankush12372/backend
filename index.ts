import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import { errorHandler } from './middleware/errorHandler';
import prisma from './config/database';
import { setupScheduledTasks } from './utils/scheduler';
import routes from './routes/index';
import discordService from './services/discordService';

// Load environment variables
dotenv.config();

// Initialize express app
const app = express();
const port = process.env.PORT || 3000;


// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// Routes
app.get('/', (_req, res) => {
  res.json({ message: 'Welcome to HubPilot Backend API' });
});

// API routes
app.use('/api', routes);

// Error handling
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connection established');
    
    // Setup scheduled tasks
    setupScheduledTasks();

    app.listen(port, () => {
      console.log(`🚀 Server is running on port ${port}`);
    });
  } catch (error) {
    console.error('❌ Error starting server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n⚠️  Shutting down gracefully...');
  try {
    await discordService.disconnect();
  } catch (error) {
    console.error('Error disconnecting Discord service:', error);
  }
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n⚠️  Shutting down gracefully...');
  try {
    await discordService.disconnect();
  } catch (error) {
    console.error('Error disconnecting Discord service:', error);
  }
  await prisma.$disconnect();
  process.exit(0);
});

startServer();