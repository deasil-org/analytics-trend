-- The founding-member offer is withdrawn (the owner, 28 October 2026): every
-- new account has the free trial, and no price is promised beyond it. Billing
-- never opened, so no account had a founding date to lose.
ALTER TABLE "Account" DROP COLUMN "foundingSince";
