-- CreateTable
CREATE TABLE "OAuthUsedCode" (
    "codeHash" TEXT NOT NULL,
    "accessTokenId" TEXT,
    "usedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OAuthUsedCode_pkey" PRIMARY KEY ("codeHash")
);

-- CreateIndex
CREATE INDEX "OAuthUsedCode_accessTokenId_idx" ON "OAuthUsedCode"("accessTokenId");

-- AddForeignKey
ALTER TABLE "OAuthUsedCode" ADD CONSTRAINT "OAuthUsedCode_accessTokenId_fkey" FOREIGN KEY ("accessTokenId") REFERENCES "AccessToken"("id") ON DELETE SET NULL ON UPDATE CASCADE;
