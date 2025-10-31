import { PrismaClient } from '../prisma/generated/prisma';
import dotenv from 'dotenv';

dotenv.config();

const {
  DB_USER,
  DB_PASSWORD,
  DB_HOST,
  DB_PORT,
  DB_NAME,
} = process.env;

// Neon requires SSL mode enabled
const databaseUrl = `postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}?sslmode=require&schema=public`;

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
  log: ['query', 'info', 'warn', 'error'],
});

prisma.$connect()
  .then(() => {
    console.log('✅ Database connection established (Neon.tech)');
  })
  .catch((error: any) => {
    console.error('❌ Unable to connect to the database:', error);
  });

export default prisma;
