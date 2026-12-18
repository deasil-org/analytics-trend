-- Website visitors are counted with nothing stored on their devices unless a
-- project turns storage on. Every project starts with it off; demo projects,
-- whose data is made up, keep their stored IDs so they still show retention.
ALTER TABLE "Project" ADD COLUMN "storage" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Project" ADD COLUMN "storedIdSeenAt" TIMESTAMP(3);
ALTER TABLE "Project" ADD COLUMN "missingIdSeenAt" TIMESTAMP(3);
UPDATE "Project" SET "storage" = true WHERE "isDemo";

ALTER TABLE "UserDay" ADD COLUMN "dayOnly" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "DaySecret" (
    "day" DATE NOT NULL,
    "secret" BYTEA NOT NULL,

    CONSTRAINT "DaySecret_pkey" PRIMARY KEY ("day")
);
