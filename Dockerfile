# ======================
# 1️⃣ Builder Stage
# ======================
FROM node:20-alpine AS builder
WORKDIR /app

# Copy dependency files
COPY package*.json tsconfig.json ./
RUN npm install

# Copy Prisma schema and generate client
COPY prisma ./prisma
RUN npx prisma generate

# Copy the rest of your source code
COPY . .

# Build the TypeScript code (IMPORTANT)
RUN npm run build


# ======================
# 2️⃣ Runtime Stage
# ======================
FROM node:20-alpine AS runner
WORKDIR /app

# Copy everything from builder
COPY --from=builder /app /app

# Expose backend port
EXPOSE 5000

# Production start: run migrations, then start without nodemon
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
