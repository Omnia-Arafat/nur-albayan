-- English becomes the site's default language and comes first in the language list; Arabic stays available.
-- Two steps, because at most one locale may be the default at any moment (locales_one_default).
UPDATE "locales" SET "is_default" = false WHERE "is_default" AND "code" <> 'en';--> statement-breakpoint
UPDATE "locales" SET "is_default" = true, "position" = 0 WHERE "code" = 'en';--> statement-breakpoint
UPDATE "locales" SET "position" = 1 WHERE "code" = 'ar';
-- Shipped English wordings that changed; a text an admin has edited is left as it is.
--> statement-breakpoint
UPDATE "ui_messages" SET "value" = 'Mastered: it leaves the bank' WHERE "namespace" = 'app' AND "locale" = 'en' AND "key" = 'mistakes.mastered' AND "value" = 'Mastered, it leaves the bank';
--> statement-breakpoint
UPDATE "ui_messages" SET "value" = 'Golden word! Worth {n} points' WHERE "namespace" = 'app' AND "locale" = 'en' AND "key" = 'cards.kind.golden' AND "value" = 'Golden word! Worth {n}';
--> statement-breakpoint
UPDATE "ui_messages" SET "value" = 'Focus! A miss costs {n} points' WHERE "namespace" = 'app' AND "locale" = 'en' AND "key" = 'cards.kind.danger' AND "value" = 'Focus! A miss costs {n}';
--> statement-breakpoint
UPDATE "ui_messages" SET "value" = 'المقروء: {done} من {total}' WHERE "namespace" = 'app' AND "locale" = 'ar' AND "key" = 'home.lessonsDone' AND "value" = '{done} من {total} صفحة';
--> statement-breakpoint
UPDATE "ui_messages" SET "value" = 'Done: {done} of {total}' WHERE "namespace" = 'app' AND "locale" = 'en' AND "key" = 'home.lessonsDone' AND "value" = '{done} of {total} pages';
