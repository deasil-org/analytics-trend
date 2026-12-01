-- Revenue on goals (spikes and revenue spec §2): the property and currency a
-- goal sums, and the sum beside each day's completions and conversions.
ALTER TABLE "Goal" ADD COLUMN "revenueKey" TEXT;
ALTER TABLE "Goal" ADD COLUMN "revenueCurrency" TEXT;
ALTER TABLE "DailyGoal" ADD COLUMN "revenue" DECIMAL(20,2);
