# ======================
# 1️⃣ Build Stage
# ======================
FROM node:18-alpine AS builder
WORKDIR /app

# Copy dependency files and install everything (not just prod deps for dev)
COPY package*.json tsconfig.json ./
RUN npm install

# Copy Prisma schema and generate client
COPY prisma ./prisma
RUN npx prisma generate

# Copy the rest of the app
COPY . .

# Optional: Run migrations if you want DB ready during build (for dev)
# RUN npx prisma migrate dev --name init

# ======================
# 2️⃣ Runtime Stage (Development)
# ======================
FROM node:18-alpine AS runner
WORKDIR /app

# Copy everything from builder (for dev we keep sources)
COPY --from=builder /app /app

# Expose backend port
EXPOSE 5000

# Default command for dev (not build)
CMD ["npm", "run", "dev","sh", "-c", "npx prisma migrate deploy && npm run start"]

