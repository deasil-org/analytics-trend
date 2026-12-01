-- The language a login reads the dashboard and its emails in (translations spec §4).
ALTER TABLE "User" ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'en';
