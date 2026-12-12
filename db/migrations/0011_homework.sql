CREATE TABLE "homework" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"teacher_profile_id" uuid NOT NULL,
	"student_name" text NOT NULL,
	"book_page" integer NOT NULL,
	"due_on" date NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "homework_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "homework" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "homework" ADD CONSTRAINT "homework_teacher_profile_id_profiles_id_fk" FOREIGN KEY ("teacher_profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "homework_teacher_idx" ON "homework" USING btree ("teacher_profile_id","created_at");--> statement-breakpoint
CREATE TRIGGER "homework_set_updated_at" BEFORE UPDATE ON "homework" FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();