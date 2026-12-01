-- A code whose membership is already gone can never be exchanged, and would
-- stop the constraint being added, so it goes first.
DELETE FROM "OAuthCode" AS code
WHERE NOT EXISTS (
  SELECT 1 FROM "Membership" AS membership
  WHERE membership."userId" = code."userId" AND membership."accountId" = code."accountId"
);

-- AddForeignKey
ALTER TABLE "OAuthCode" ADD CONSTRAINT "OAuthCode_userId_accountId_fkey" FOREIGN KEY ("userId", "accountId") REFERENCES "Membership"("userId", "accountId") ON DELETE CASCADE ON UPDATE CASCADE;
