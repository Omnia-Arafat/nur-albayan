CREATE TABLE "pin_misses" (
	"key" text PRIMARY KEY NOT NULL,
	"misses" integer NOT NULL,
	"locked_until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pin_misses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "pin_misses_until_idx" ON "pin_misses" USING btree ("locked_until");