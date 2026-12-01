-- CreateTable
CREATE TABLE "DailyDimension" (
    "projectId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "events" INTEGER NOT NULL,
    "visitors" INTEGER,

    CONSTRAINT "DailyDimension_pkey" PRIMARY KEY ("projectId","day","name","dimension","value")
);

-- CreateIndex
CREATE INDEX "DailyDimension_projectId_dimension_name_day_idx" ON "DailyDimension"("projectId", "dimension", "name", "day");
