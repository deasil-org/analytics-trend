-- The traffic-spike alert (spikes and revenue spec §1): each member's choice,
-- null following their role, and the day a project was last alerted.
ALTER TABLE "Membership" ADD COLUMN "spikeAlert" BOOLEAN;
ALTER TABLE "Project" ADD COLUMN "spikeAlertedOn" TIMESTAMP(3);
