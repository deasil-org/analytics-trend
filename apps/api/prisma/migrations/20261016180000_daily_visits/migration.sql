-- AlterTable
ALTER TABLE "Project" ADD COLUMN "visitsFrom" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "DailyVisit" (
    "projectId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "dimension" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "visits" INTEGER NOT NULL,
    "bounces" INTEGER NOT NULL,
    "seconds" BIGINT NOT NULL,

    CONSTRAINT "DailyVisit_pkey" PRIMARY KEY ("projectId","day","dimension","value")
);

-- CreateIndex
CREATE INDEX "DailyVisit_projectId_dimension_day_idx" ON "DailyVisit"("projectId", "dimension", "day");
