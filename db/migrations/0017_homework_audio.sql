CREATE TABLE "homework_recordings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"homework_id" uuid NOT NULL,
	"item_id" text,
	"path" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer,
	"duration_ms" integer,
	"parent_mark" text,
	"redo" boolean DEFAULT false NOT NULL,
	"confirmed_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "homework_recordings_path_unique" UNIQUE("path")
);
--> statement-breakpoint
ALTER TABLE "homework_recordings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN "audio_mode" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN "review" text;--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN "teacher_note" text;--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "homework_recordings" ADD CONSTRAINT "homework_recordings_homework_id_homework_id_fk" FOREIGN KEY ("homework_id") REFERENCES "public"."homework"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "homework_recordings_hw_idx" ON "homework_recordings" USING btree ("homework_id","created_at");--> statement-breakpoint
CREATE TRIGGER "homework_recordings_set_updated_at" BEFORE UPDATE ON "homework_recordings" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
