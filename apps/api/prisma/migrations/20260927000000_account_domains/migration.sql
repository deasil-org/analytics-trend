-- CreateTable
CREATE TABLE "AccountDomain" (
    "accountId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "method" TEXT,
    "dnsToken" TEXT NOT NULL,
    "lastCheckedAt" TIMESTAMP(3),
    "requestedBy" TEXT,
    "requestedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "rejectedReason" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountDomain_pkey" PRIMARY KEY ("accountId","domain")
);

-- CreateTable
CREATE TABLE "ProtectedDomain" (
    "domain" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProtectedDomain_pkey" PRIMARY KEY ("domain")
);

-- CreateIndex
CREATE INDEX "AccountDomain_status_idx" ON "AccountDomain"("status");

-- CreateIndex
CREATE INDEX "AccountDomain_domain_idx" ON "AccountDomain"("domain");

-- AddForeignKey
ALTER TABLE "AccountDomain" ADD CONSTRAINT "AccountDomain_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The providers no account may claim (spec Appendix A). Operators add more
-- from the admin screen; this is only the starting list.
INSERT INTO "ProtectedDomain" ("domain") VALUES
  ('gmail.com'), ('googlemail.com'), ('outlook.com'), ('hotmail.com'), ('hotmail.co.uk'),
  ('hotmail.fr'), ('hotmail.com.br'), ('live.com'), ('live.co.uk'), ('msn.com'), ('yahoo.com'),
  ('yahoo.co.uk'), ('yahoo.fr'), ('yahoo.com.br'), ('ymail.com'), ('rocketmail.com'), ('aol.com'),
  ('icloud.com'), ('me.com'), ('mac.com'), ('proton.me'), ('protonmail.com'), ('protonmail.ch'),
  ('pm.me'), ('gmx.com'), ('gmx.net'), ('gmx.de'), ('web.de'), ('t-online.de'), ('mail.com'),
  ('zoho.com'), ('zohomail.com'), ('yandex.com'), ('yandex.ru'), ('mail.ru'), ('qq.com'),
  ('163.com'), ('126.com'), ('naver.com'), ('daum.net'), ('fastmail.com'), ('hey.com'),
  ('tutanota.com'), ('tuta.io'), ('mailbox.org'), ('posteo.de'), ('hushmail.com'), ('duck.com'),
  ('libero.it'), ('orange.fr'), ('free.fr'), ('laposte.net'), ('btinternet.com'), ('sky.com'),
  ('comcast.net'), ('verizon.net'), ('att.net'), ('sbcglobal.net'), ('bigpond.com'), ('shaw.ca'),
  ('rogers.com'), ('uol.com.br'), ('bol.com.br'), ('terra.com.br'), ('rediffmail.com')
ON CONFLICT DO NOTHING;
