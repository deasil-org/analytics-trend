-- AlterTable
ALTER TABLE "Invitation" ADD COLUMN     "emailedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Invitation_emailedAt_idx" ON "Invitation"("emailedAt");
