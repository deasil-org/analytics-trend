-- CreateTable
CREATE TABLE "MembershipProject" (
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "MembershipProject_pkey" PRIMARY KEY ("userId","accountId","projectId")
);

-- CreateTable
CREATE TABLE "InvitationProject" (
    "invitationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "InvitationProject_pkey" PRIMARY KEY ("invitationId","projectId")
);

-- CreateIndex
CREATE INDEX "MembershipProject_projectId_idx" ON "MembershipProject"("projectId");

-- CreateIndex
CREATE INDEX "InvitationProject_projectId_idx" ON "InvitationProject"("projectId");

-- AddForeignKey
ALTER TABLE "MembershipProject" ADD CONSTRAINT "MembershipProject_userId_accountId_fkey" FOREIGN KEY ("userId", "accountId") REFERENCES "Membership"("userId", "accountId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipProject" ADD CONSTRAINT "MembershipProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvitationProject" ADD CONSTRAINT "InvitationProject_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "Invitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvitationProject" ADD CONSTRAINT "InvitationProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Everyone keeps what they see today: each Read and Write member, and each
-- open Read or Write invitation, gets every project its account has now.
-- Admins need no rows. Projects created later go to nobody's list.
INSERT INTO "MembershipProject" ("userId", "accountId", "projectId")
SELECT m."userId", m."accountId", p."id"
FROM "Membership" m
JOIN "Project" p ON p."accountId" = m."accountId"
WHERE m."role" <> 'admin';

INSERT INTO "InvitationProject" ("invitationId", "projectId")
SELECT i."id", p."id"
FROM "Invitation" i
JOIN "Project" p ON p."accountId" = i."accountId"
WHERE i."role" <> 'admin' AND i."acceptedAt" IS NULL AND i."revokedAt" IS NULL;
