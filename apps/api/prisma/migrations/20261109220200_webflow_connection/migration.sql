-- CreateTable
CREATE TABLE "WebflowConnection" (
    "id" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "siteName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebflowConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WebflowConnection_createdAt_idx" ON "WebflowConnection"("createdAt");
