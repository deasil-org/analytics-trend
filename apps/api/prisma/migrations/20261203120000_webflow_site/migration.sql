-- A Webflow site's access is now held while our script is on the site, so
-- uninstalling the app can take it off; a connection held for an hour at most
-- goes. Rows in flight are dropped: their owner opens the app again.
DROP TABLE "WebflowConnection";

-- CreateTable
CREATE TABLE "WebflowSite" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "siteName" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "installed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebflowSite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WebflowSite_siteId_key" ON "WebflowSite"("siteId");

-- CreateIndex
CREATE INDEX "WebflowSite_checkedAt_idx" ON "WebflowSite"("checkedAt");
