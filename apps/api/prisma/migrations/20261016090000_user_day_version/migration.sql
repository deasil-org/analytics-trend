-- AlterTable
ALTER TABLE "UserDay" ADD COLUMN "appVersion" TEXT, ADD COLUMN "appVersionAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Project" ADD COLUMN "versionsSeenAt" TIMESTAMP(3);
