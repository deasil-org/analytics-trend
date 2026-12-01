-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "noEventsAlert" BOOLEAN,
ADD COLUMN     "weeklyReport" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "lastReceivedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ReportSend" (
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "week" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportSend_pkey" PRIMARY KEY ("userId","accountId","week")
);

-- CreateTable
CREATE TABLE "ProjectSilence" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "since" TIMESTAMP(3) NOT NULL,
    "alertedAt" TIMESTAMP(3) NOT NULL,
    "recoveredAt" TIMESTAMP(3),

    CONSTRAINT "ProjectSilence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReportSend_sentAt_idx" ON "ReportSend"("sentAt");

-- CreateIndex
CREATE INDEX "ProjectSilence_projectId_idx" ON "ProjectSilence"("projectId");

-- CreateIndex
CREATE INDEX "ProjectSilence_recoveredAt_idx" ON "ProjectSilence"("recoveredAt");

-- AddForeignKey
ALTER TABLE "ReportSend" ADD CONSTRAINT "ReportSend_userId_accountId_fkey" FOREIGN KEY ("userId", "accountId") REFERENCES "Membership"("userId", "accountId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSilence" ADD CONSTRAINT "ProjectSilence_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
