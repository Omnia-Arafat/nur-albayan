CREATE TABLE "teacher_pens" (
	"profile_id" uuid NOT NULL,
	"page" text NOT NULL,
	"strokes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teacher_pens_profile_id_page_pk" PRIMARY KEY("profile_id","page")
);
--> statement-breakpoint
ALTER TABLE "teacher_pens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "prefs_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "placement" jsonb;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "ladder_peaks" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "effort_days" ADD COLUMN "pages" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "mistake_bank" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "teacher_pens" ADD CONSTRAINT "teacher_pens_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;