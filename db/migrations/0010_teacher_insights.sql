CREATE TYPE "public"."notice_display" AS ENUM('popup', 'banner');--> statement-breakpoint
CREATE TABLE "teacher_cards" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"platforms" text[] DEFAULT '{}' NOT NULL,
	"ages" text[] DEFAULT '{}' NOT NULL,
	"students_language" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"heard_from" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "teacher_cards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "teacher_days" (
	"profile_id" uuid NOT NULL,
	"day" date NOT NULL,
	"seconds" integer DEFAULT 0 NOT NULL,
	"uses" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "teacher_days_profile_id_day_pk" PRIMARY KEY("profile_id","day")
);
--> statement-breakpoint
ALTER TABLE "teacher_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "teacher_notice_deliveries" (
	"notice_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"seen_at" timestamp with time zone,
	"clicked_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	CONSTRAINT "teacher_notice_deliveries_notice_id_profile_id_pk" PRIMARY KEY("notice_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "teacher_notice_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "teacher_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"body_ar" text NOT NULL,
	"body_en" text NOT NULL,
	"button_ar" text,
	"button_en" text,
	"button_url" text,
	"display" "notice_display" NOT NULL,
	"conditions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "teacher_notices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tool_days" (
	"day" date NOT NULL,
	"tool" text NOT NULL,
	"uses" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tool_days_day_tool_pk" PRIMARY KEY("day","tool")
);
--> statement-breakpoint
ALTER TABLE "tool_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "teacher_cards" ADD CONSTRAINT "teacher_cards_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_days" ADD CONSTRAINT "teacher_days_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_notice_deliveries" ADD CONSTRAINT "teacher_notice_deliveries_notice_id_teacher_notices_id_fk" FOREIGN KEY ("notice_id") REFERENCES "public"."teacher_notices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_notice_deliveries" ADD CONSTRAINT "teacher_notice_deliveries_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_notices" ADD CONSTRAINT "teacher_notices_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "teacher_notice_deliveries_profile_id_index" ON "teacher_notice_deliveries" USING btree ("profile_id");--> statement-breakpoint
CREATE TRIGGER "teacher_cards_set_updated_at" BEFORE UPDATE ON "teacher_cards" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "teacher_notices_set_updated_at" BEFORE UPDATE ON "teacher_notices" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
