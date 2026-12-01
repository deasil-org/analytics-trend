-- CreateTable
CREATE TABLE "HistoryImport" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "label" TEXT,
    "externalId" TEXT,
    "hostname" TEXT,
    "firstDay" TIMESTAMP(3),
    "lastDay" TIMESTAMP(3),
    "cursor" JSONB,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "withheld" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "HistoryImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportedDay" (
    "importId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "dimension" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "visitors" INTEGER NOT NULL,
    "newVisitors" INTEGER,
    "views" INTEGER,
    "visits" INTEGER,
    "bounces" INTEGER,
    "seconds" BIGINT,

    CONSTRAINT "ImportedDay_pkey" PRIMARY KEY ("importId","day","dimension","value")
);

-- CreateTable
CREATE TABLE "ImportedEvent" (
    "importId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "visitors" INTEGER,

    CONSTRAINT "ImportedEvent_pkey" PRIMARY KEY ("importId","day","name")
);

-- CreateTable
CREATE TABLE "ImportCredential" (
    "importId" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,

    CONSTRAINT "ImportCredential_pkey" PRIMARY KEY ("importId")
);

-- CreateIndex
CREATE INDEX "HistoryImport_projectId_status_idx" ON "HistoryImport"("projectId", "status");

-- CreateIndex
CREATE INDEX "ImportedDay_projectId_dimension_day_idx" ON "ImportedDay"("projectId", "dimension", "day");

-- CreateIndex
CREATE INDEX "ImportedEvent_projectId_day_idx" ON "ImportedEvent"("projectId", "day");

-- AddForeignKey
ALTER TABLE "HistoryImport" ADD CONSTRAINT "HistoryImport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedDay" ADD CONSTRAINT "ImportedDay_importId_fkey" FOREIGN KEY ("importId") REFERENCES "HistoryImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedEvent" ADD CONSTRAINT "ImportedEvent_importId_fkey" FOREIGN KEY ("importId") REFERENCES "HistoryImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportCredential" ADD CONSTRAINT "ImportCredential_importId_fkey" FOREIGN KEY ("importId") REFERENCES "HistoryImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
