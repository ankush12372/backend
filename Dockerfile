# ======================
FROM node:20-alpine AS builder
WORKDIR /app

# Copy dependency files and install all deps (including dev)
COPY package*.json tsconfig.json ./
RUN npm install

# Copy Prisma schema and generate client (no migrations here)
COPY prisma ./prisma
RUN npx prisma generate
#RUN npx prisma migrate dev --name init

# Copy the rest of the app source
COPY . .

# ======================
# 2️⃣ Runtime Stage (Development or Production)
# ======================
FROM node:20-alpine AS runner
WORKDIR /app

# Copy everything from builder
COPY --from=builder /app /app

# Expose backend port
EXPOSE 5000

# Default startup command
# Run migrations safely at runtime (when DATABASE_URL is available)
CMD npx prisma migrate deploy && npm run dev

