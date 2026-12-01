-- AlterTable
ALTER TABLE "UserDay" ADD COLUMN     "campaign" TEXT,
ADD COLUMN     "channel" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "source" TEXT;

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_source_idx" ON "UserDay"("projectId", "day", "source");

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_channel_idx" ON "UserDay"("projectId", "day", "channel");

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_country_idx" ON "UserDay"("projectId", "day", "country");
