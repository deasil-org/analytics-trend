-- Plans, the trial, usage limits and billing are no longer the core's: a
-- self-hosted copy never had them, and analyticstrend.com keeps them in its own
-- build. This drops their columns and tables.
--
-- On analyticstrend.com, this must be the newest migration when it first
-- deploys, and its build's start-up copies these columns and tables into its
-- own schema before `prisma migrate deploy` runs it.

-- DropForeignKey
ALTER TABLE "PlanChange" DROP CONSTRAINT "PlanChange_accountId_fkey";
ALTER TABLE "UsageNotice" DROP CONSTRAINT "UsageNotice_accountId_fkey";
ALTER TABLE "BillingNotice" DROP CONSTRAINT "BillingNotice_accountId_fkey";

-- DropIndex
DROP INDEX "Account_billingCustomerId_key";

-- AlterTable
ALTER TABLE "Account" DROP COLUMN "plan",
DROP COLUMN "trialEndsAt",
DROP COLUMN "overLimitFor",
DROP COLUMN "pausedFor",
DROP COLUMN "billingStatus",
DROP COLUMN "billingInterval",
DROP COLUMN "billingCurrency",
DROP COLUMN "billingCustomerId",
DROP COLUMN "billingSubscriptionId",
DROP COLUMN "renewsAt",
DROP COLUMN "lapsedAt",
DROP COLUMN "dataRemovedAt",
DROP COLUMN "refusedAt",
DROP COLUMN "welcomedAt";

-- DropTable
DROP TABLE "PlanChange";
DROP TABLE "UsageNotice";
DROP TABLE "BillingSettings";
DROP TABLE "BillingNotice";
DROP TABLE "BillingEvent";
