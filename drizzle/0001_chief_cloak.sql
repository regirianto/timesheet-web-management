CREATE TYPE "public"."attendance_status" AS ENUM('HADIR', 'CUTI', 'SAKIT', 'IZIN', 'LIBUR');--> statement-breakpoint
CREATE TYPE "public"."print_template" AS ENUM('standard', 'full_calendar');--> statement-breakpoint
ALTER TABLE "timesheet_entries" ADD COLUMN "start_time" varchar(10);--> statement-breakpoint
ALTER TABLE "timesheet_entries" ADD COLUMN "end_time" varchar(10);--> statement-breakpoint
ALTER TABLE "timesheet_entries" ADD COLUMN "attendance_status" "attendance_status" DEFAULT 'HADIR' NOT NULL;--> statement-breakpoint
ALTER TABLE "timesheet_entries" ADD COLUMN "supervisor" varchar(120);--> statement-breakpoint
ALTER TABLE "timesheet_entries" ADD COLUMN "notes" varchar(255);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "nip" varchar(50);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "company_name" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "default_start_time" varchar(10) DEFAULT '08:30';--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "default_end_time" varchar(10) DEFAULT '17:30';--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "supervisor_name" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "approver_name" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "approver_title" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "acknowledger_name" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "acknowledger_title" varchar(120);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "print_template" "print_template" DEFAULT 'full_calendar' NOT NULL;