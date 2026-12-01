-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "allowAnyFirefoxSafari" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowedOrigins" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ProjectOrigin" (
    "projectId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "accepted" INTEGER NOT NULL DEFAULT 0,
    "refused" INTEGER NOT NULL DEFAULT 0,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectOrigin_pkey" PRIMARY KEY ("projectId","origin")
);

-- CreateIndex
CREATE INDEX "ProjectOrigin_lastSeenAt_idx" ON "ProjectOrigin"("lastSeenAt");

-- AddForeignKey
ALTER TABLE "ProjectOrigin" ADD CONSTRAINT "ProjectOrigin_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
