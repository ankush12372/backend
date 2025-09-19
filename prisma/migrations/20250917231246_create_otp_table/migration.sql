/*
  Warnings:

  - You are about to drop the column `otp_attempts` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `otp_code` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `otp_expires_at` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."users" DROP COLUMN "otp_attempts",
DROP COLUMN "otp_code",
DROP COLUMN "otp_expires_at";

-- CreateTable
CREATE TABLE "public"."otps" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "otp" VARCHAR(10) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "otps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "otps_email_key" ON "public"."otps"("email");
