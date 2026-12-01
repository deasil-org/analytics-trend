-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "billingCurrency" TEXT,
ADD COLUMN     "billingCustomerId" TEXT,
ADD COLUMN     "billingInterval" TEXT,
ADD COLUMN     "billingStatus" TEXT NOT NULL DEFAULT 'none',
ADD COLUMN     "billingSubscriptionId" TEXT,
ADD COLUMN     "dataRemovedAt" TIMESTAMP(3),
ADD COLUMN     "foundingSince" TIMESTAMP(3),
ADD COLUMN     "lapsedAt" TIMESTAMP(3),
ADD COLUMN     "refusedAt" TIMESTAMP(3),
ADD COLUMN     "renewsAt" TIMESTAMP(3),
ADD COLUMN     "welcomedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BillingSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "BillingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingNotice" (
    "accountId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingNotice_pkey" PRIMARY KEY ("accountId","key")
);

-- CreateTable
CREATE TABLE "BillingEvent" (
    "id" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Account_billingCustomerId_key" ON "Account"("billingCustomerId");

-- AddForeignKey
ALTER TABLE "BillingNotice" ADD CONSTRAINT "BillingNotice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

