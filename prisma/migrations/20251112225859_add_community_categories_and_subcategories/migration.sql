/*
  Warnings:

  - You are about to drop the column `category` on the `communities` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "SubCategory" AS ENUM ('discussions', 'lessons', 'calendar', 'members', 'leaderboard', 'events', 'rewards');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PostType" ADD VALUE 'session';
ALTER TYPE "PostType" ADD VALUE 'channel';

-- DropIndex
DROP INDEX "communities_category_idx";

-- AlterTable
ALTER TABLE "communities" DROP COLUMN "category",
ADD COLUMN     "is_default_community" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "category_id" TEXT,
ADD COLUMN     "sub_category" "SubCategory" NOT NULL DEFAULT 'discussions';

-- DropEnum
DROP TYPE "CommunityCategory";

-- CreateTable
CREATE TABLE "community_categories" (
    "id" TEXT NOT NULL,
    "community_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "icon" VARCHAR(50),
    "order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "community_categories_community_id_idx" ON "community_categories"("community_id");

-- CreateIndex
CREATE UNIQUE INDEX "community_categories_community_id_slug_key" ON "community_categories"("community_id", "slug");

-- CreateIndex
CREATE INDEX "communities_is_default_community_idx" ON "communities"("is_default_community");

-- CreateIndex
CREATE INDEX "posts_category_id_idx" ON "posts"("category_id");

-- CreateIndex
CREATE INDEX "posts_type_idx" ON "posts"("type");

-- AddForeignKey
ALTER TABLE "community_categories" ADD CONSTRAINT "community_categories_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "community_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
