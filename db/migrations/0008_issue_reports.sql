CREATE TYPE "public"."issue_kind" AS ENUM('text', 'sound', 'layout', 'game', 'reader', 'other');--> statement-breakpoint
CREATE TYPE "public"."issue_status" AS ENUM('new', 'working', 'done');--> statement-breakpoint
CREATE TABLE "issue_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "issue_reports_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kind" "issue_kind" NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"contact" text,
	"page_url" text NOT NULL,
	"context" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reporter_profile_id" uuid,
	"reporter_student_id" uuid,
	"reporter_role" text,
	"image_path" text,
	"status" "issue_status" DEFAULT 'new' NOT NULL,
	"sender_key" text NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "issue_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "issue_reports" ADD CONSTRAINT "issue_reports_reporter_profile_id_profiles_id_fk" FOREIGN KEY ("reporter_profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_reports" ADD CONSTRAINT "issue_reports_reporter_student_id_students_id_fk" FOREIGN KEY ("reporter_student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issue_reports_status_idx" ON "issue_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "issue_reports_sender_idx" ON "issue_reports" USING btree ("sender_key","created_at");--> statement-breakpoint
CREATE TRIGGER "issue_reports_set_updated_at" BEFORE UPDATE ON "issue_reports" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
