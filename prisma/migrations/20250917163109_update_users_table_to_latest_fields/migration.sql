/*
  Warnings:

  - You are about to drop the column `address` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `city` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `cover_image` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `first_name` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `last_name` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `onboarding_status` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `profile_pic` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `state` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `zip_code` on the `users` table. All the data in the column will be lost.
  - You are about to alter the column `email` on the `users` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(100)`.
  - You are about to alter the column `password` on the `users` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(255)`.
  - The `role` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - A unique constraint covering the columns `[google_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[facebook_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[instagram_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[apple_id]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `full_name` to the `users` table without a default value. This is not possible if the table is not empty.
  - Made the column `password` on table `users` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "public"."LoginMethod" AS ENUM ('email', 'google', 'facebook', 'instagram', 'apple');

-- CreateEnum
CREATE TYPE "public"."Role" AS ENUM ('guest', 'member', 'pilot', 'admin', 'sub_admin');

-- AlterTable
ALTER TABLE "public"."users" DROP COLUMN "address",
DROP COLUMN "city",
DROP COLUMN "cover_image",
DROP COLUMN "first_name",
DROP COLUMN "last_name",
DROP COLUMN "onboarding_status",
DROP COLUMN "phone",
DROP COLUMN "profile_pic",
DROP COLUMN "state",
DROP COLUMN "zip_code",
ADD COLUMN     "apple_id" VARCHAR(255),
ADD COLUMN     "avatar_url" VARCHAR(500),
ADD COLUMN     "bio_completed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bio_text" TEXT,
ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "facebook_id" VARCHAR(255),
ADD COLUMN     "full_name" VARCHAR(100) NOT NULL,
ADD COLUMN     "google_id" VARCHAR(255),
ADD COLUMN     "instagram_id" VARCHAR(255),
ADD COLUMN     "interests" JSON,
ADD COLUMN     "login_method" "public"."LoginMethod" NOT NULL DEFAULT 'email',
ADD COLUMN     "otp_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "otp_code" VARCHAR(6),
ADD COLUMN     "otp_expires_at" TIMESTAMP(3),
ADD COLUMN     "skills" JSON,
ADD COLUMN     "terms_accepted" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "email" SET DATA TYPE VARCHAR(100),
ALTER COLUMN "password" SET NOT NULL,
ALTER COLUMN "password" SET DATA TYPE VARCHAR(255),
DROP COLUMN "role",
ADD COLUMN     "role" "public"."Role" NOT NULL DEFAULT 'member';

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "public"."users"("google_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_facebook_id_key" ON "public"."users"("facebook_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_instagram_id_key" ON "public"."users"("instagram_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_apple_id_key" ON "public"."users"("apple_id");
