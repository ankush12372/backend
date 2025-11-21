-- AlterTable
ALTER TABLE "events" DROP COLUMN "meeting_url";

-- AlterTable
ALTER TABLE "users" ADD COLUMN "banner_url" VARCHAR(500);

-- CreateIndex
CREATE UNIQUE INDEX "zoom_meetings_event_id_key" ON "zoom_meetings"("event_id");
