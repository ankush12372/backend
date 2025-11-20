/*
  Warnings:

  - You are about to drop the column `eventId` on the `zoom_meetings` table. All the data in the column will be lost.
  - You are about to drop the column `joinUrl` on the `zoom_meetings` table. All the data in the column will be lost.
  - You are about to drop the column `meetingId` on the `zoom_meetings` table. All the data in the column will be lost.
  - You are about to drop the column `startUrl` on the `zoom_meetings` table. All the data in the column will be lost.
  - Added the required column `event_id` to the `zoom_meetings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `join_url` to the `zoom_meetings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `meeting_id` to the `zoom_meetings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `start_url` to the `zoom_meetings` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "zoom_meetings" DROP CONSTRAINT "zoom_meetings_eventId_fkey";

-- AlterTable
ALTER TABLE "zoom_meetings" DROP COLUMN "eventId",
DROP COLUMN "joinUrl",
DROP COLUMN "meetingId",
DROP COLUMN "startUrl",
ADD COLUMN     "event_id" TEXT NOT NULL,
ADD COLUMN     "join_url" TEXT NOT NULL,
ADD COLUMN     "meeting_id" TEXT NOT NULL,
ADD COLUMN     "start_url" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "zoom_meetings" ADD CONSTRAINT "zoom_meetings_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
