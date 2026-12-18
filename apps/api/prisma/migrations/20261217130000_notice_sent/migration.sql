-- A one-time notice about a change to the service, sent once to each Admin of
-- each account it concerns.
CREATE TABLE "NoticeSent" (
    "notice" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoticeSent_pkey" PRIMARY KEY ("notice","userId","accountId")
);

CREATE INDEX "NoticeSent_userId_idx" ON "NoticeSent"("userId");
CREATE INDEX "NoticeSent_accountId_idx" ON "NoticeSent"("accountId");

ALTER TABLE "NoticeSent" ADD CONSTRAINT "NoticeSent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NoticeSent" ADD CONSTRAINT "NoticeSent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
