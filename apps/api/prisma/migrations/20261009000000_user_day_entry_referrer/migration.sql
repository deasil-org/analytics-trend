-- AlterTable
ALTER TABLE "UserDay" ADD COLUMN     "entryPath" TEXT,
ADD COLUMN     "referrer" TEXT;

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_entryPath_idx" ON "UserDay"("projectId", "day", "entryPath");

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_referrer_idx" ON "UserDay"("projectId", "day", "referrer");
