ALTER TABLE "user" ADD COLUMN "approvers" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "approver_name";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "approver_title";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "acknowledger_name";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "acknowledger_title";