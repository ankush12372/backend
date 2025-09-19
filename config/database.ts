import { PrismaClient } from '../prisma/generated/prisma';
import dotenv from 'dotenv';

dotenv.config();

// Create Prisma client instance
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    },
  },
  log: ['query', 'info', 'warn', 'error'],
});

// Test the connection
prisma.$connect()
  .then(() => {
    console.log('Database connection established');
  })
  .catch((error : any) => {
    console.error('Unable to connect to the database:', error);
  });

export default prisma;