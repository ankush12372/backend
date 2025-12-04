/*
  Warnings:

  - You are about to drop the column `lessonId` on the `lesson_modules` table. All the data in the column will be lost.
  - You are about to drop the column `introVideo` on the `lessons` table. All the data in the column will be lost.
  - You are about to drop the column `thumbNail` on the `lessons` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `lessons` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "lesson_modules" DROP CONSTRAINT "lesson_modules_lessonId_fkey";

-- DropForeignKey
ALTER TABLE "lessons" DROP CONSTRAINT "lessons_userId_fkey";

-- AlterTable
ALTER TABLE "lesson_modules" DROP COLUMN "lessonId",
ADD COLUMN     "lesson_id" TEXT;

-- AlterTable
ALTER TABLE "lessons" DROP COLUMN "introVideo",
DROP COLUMN "thumbNail",
DROP COLUMN "userId",
ADD COLUMN     "intro_video" TEXT,
ADD COLUMN     "thumb_nail" TEXT,
ADD COLUMN     "user_id" TEXT;

-- CreateIndex
CREATE INDEX "lesson_modules_lesson_id_idx" ON "lesson_modules"("lesson_id");

-- CreateIndex
CREATE INDEX "lessons_user_id_idx" ON "lessons"("user_id");

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_modules" ADD CONSTRAINT "lesson_modules_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
