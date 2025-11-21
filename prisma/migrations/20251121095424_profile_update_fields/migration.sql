/*
  Warnings:

  - You are about to drop the column `meeting_url` on the `events` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[event_id]` on the table `zoom_meetings` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "events" DROP COLUMN "meeting_url";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "banner_url" VARCHAR(500);

-- CreateIndex
CREATE UNIQUE INDEX "zoom_meetings_event_id_key" ON "zoom_meetings"("event_id");
