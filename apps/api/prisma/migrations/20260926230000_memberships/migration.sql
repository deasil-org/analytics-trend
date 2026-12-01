-- Memberships replace User.accountId: one login, any number of accounts.
CREATE TABLE "Membership" (
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("userId","accountId")
);

CREATE INDEX "Membership_accountId_idx" ON "Membership"("accountId");

ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every existing user becomes the admin of the account they have today, dated
-- from when they joined it, so "oldest membership" keeps meaning the account
-- they have always had.
INSERT INTO "Membership" ("userId", "accountId", "role", "createdAt")
SELECT "id", "accountId", 'admin', "createdAt" FROM "User";

ALTER TABLE "User" DROP CONSTRAINT "User_accountId_fkey";
DROP INDEX "User_accountId_idx";
ALTER TABLE "User" DROP COLUMN "accountId";

-- Renamed rather than dropped and re-added, so operators keep their flag.
ALTER TABLE "User" RENAME COLUMN "isAdmin" TO "isOperator";
