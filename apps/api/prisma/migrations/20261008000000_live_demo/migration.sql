-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "demoFilledUntil" TIMESTAMP(3),
ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false;
