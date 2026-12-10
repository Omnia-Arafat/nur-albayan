-- English becomes the site's default language and comes first in the language list; Arabic stays available.
-- Two steps, because at most one locale may be the default at any moment (locales_one_default).
UPDATE "locales" SET "is_default" = false WHERE "is_default" AND "code" <> 'en';--> statement-breakpoint
UPDATE "locales" SET "is_default" = true, "position" = 0 WHERE "code" = 'en';--> statement-breakpoint
UPDATE "locales" SET "position" = 1 WHERE "code" = 'ar';
