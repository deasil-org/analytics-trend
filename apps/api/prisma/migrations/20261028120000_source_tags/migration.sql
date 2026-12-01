-- A visitor-day keeps its tagged link's medium, content and term beside its
-- campaign (questions spec §4.1), so Sources can group by each.
ALTER TABLE "UserDay" ADD COLUMN "medium" TEXT;
ALTER TABLE "UserDay" ADD COLUMN "content" TEXT;
ALTER TABLE "UserDay" ADD COLUMN "term" TEXT;
