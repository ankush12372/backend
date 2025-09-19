# HubPilot Backend

A modern Express.js backend with TypeScript, Prisma, and PostgreSQL.

## Prerequisites

- Node.js (v14 or higher)
- PostgreSQL installed and running
- npm or yarn package manager

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure your environment variables:
- Copy `.env.example` to `.env`
- Update the `DATABASE_URL` with your PostgreSQL credentials

3. Initialize the database:
```bash
npx prisma migrate dev --name init
```

4. Generate Prisma Client:
```bash
npx prisma generate
```

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build the application for production
- `npm start` - Start the production server

## Project Structure

- `/` - Source code
  - `index.ts` - Application entry point
- `prisma/` - Prisma schema and migrations
- `dist/` - Compiled JavaScript code

## API Endpoints

- `GET /` - Welcome message
- `POST /users` - Create a new user
- `GET /users` - Get all users

## Database Schema

### User
- `id` (Int, Primary Key)
- `email` (String, Unique)
- `name` (String, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)