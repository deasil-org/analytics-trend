-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "writeKey" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" BIGSERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "anonymousId" TEXT NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL,
    "props" JSONB,
    "client" TEXT NOT NULL,
    "clientVersion" TEXT NOT NULL,
    "appVersion" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserDay" (
    "projectId" TEXT NOT NULL,
    "anonymousId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "firstSeen" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "UserDay_pkey" PRIMARY KEY ("projectId","anonymousId","day")
);

-- CreateTable
CREATE TABLE "DailyEventCount" (
    "projectId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "DailyEventCount_pkey" PRIMARY KEY ("projectId","day","name")
);

-- CreateIndex
CREATE UNIQUE INDEX "Project_writeKey_key" ON "Project"("writeKey");

-- CreateIndex
CREATE INDEX "Event_projectId_ts_idx" ON "Event"("projectId", "ts");

-- CreateIndex
CREATE INDEX "Event_projectId_name_ts_idx" ON "Event"("projectId", "name", "ts");

-- CreateIndex
CREATE INDEX "UserDay_projectId_day_idx" ON "UserDay"("projectId", "day");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
