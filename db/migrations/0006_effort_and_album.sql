CREATE TABLE "album_words" (
	"student_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"added_on" date NOT NULL,
	CONSTRAINT "album_words_student_id_item_id_pk" PRIMARY KEY("student_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "album_words" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "effort_days" (
	"student_id" uuid NOT NULL,
	"day" date NOT NULL,
	"seconds" integer DEFAULT 0 NOT NULL,
	"words" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "effort_days_student_id_day_pk" PRIMARY KEY("student_id","day")
);
--> statement-breakpoint
ALTER TABLE "effort_days" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "album_words" ADD CONSTRAINT "album_words_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "album_words" ADD CONSTRAINT "album_words_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "effort_days" ADD CONSTRAINT "effort_days_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;