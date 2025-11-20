-- AlterTable
ALTER TABLE "events" ADD COLUMN     "category_id" TEXT;

-- CreateIndex
CREATE INDEX "events_category_id_idx" ON "events"("category_id");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "community_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
