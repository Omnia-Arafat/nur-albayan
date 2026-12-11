DROP TABLE "items_i18n" CASCADE;--> statement-breakpoint
DROP TABLE "riddles" CASCADE;--> statement-breakpoint
DROP TABLE "riddles_i18n" CASCADE;--> statement-breakpoint
DROP TABLE "rules" CASCADE;--> statement-breakpoint
DROP TABLE "rules_i18n" CASCADE;--> statement-breakpoint
DROP TABLE "lesson_game_overrides" CASCADE;--> statement-breakpoint
DROP TABLE "permissions_i18n" CASCADE;--> statement-breakpoint
DROP TABLE "levels" CASCADE;--> statement-breakpoint
DROP TABLE "levels_i18n" CASCADE;--> statement-breakpoint
ALTER TABLE "books" DROP CONSTRAINT "books_cover_asset_id_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "items" DROP CONSTRAINT "items_audio_asset_id_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "lessons" DROP CONSTRAINT "lessons_scan_asset_id_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_messages" DROP CONSTRAINT "feedback_messages_sound_asset_id_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "avatars" DROP CONSTRAINT "avatars_asset_id_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "themes" DROP COLUMN "published_at";--> statement-breakpoint
ALTER TABLE "books" DROP COLUMN "cover_asset_id";--> statement-breakpoint
ALTER TABLE "card_types" DROP COLUMN "frame_token_key";--> statement-breakpoint
ALTER TABLE "items" DROP COLUMN "audio_asset_id";--> statement-breakpoint
ALTER TABLE "lessons" DROP COLUMN "scan_asset_id";--> statement-breakpoint
ALTER TABLE "lessons" DROP COLUMN "published_at";--> statement-breakpoint
ALTER TABLE "feedback_messages" DROP COLUMN "sound_asset_id";--> statement-breakpoint
ALTER TABLE "avatars" DROP COLUMN "asset_id";--> statement-breakpoint
-- Data cleanup (hand-written).
-- UI texts: the app ships them (seed/ui-messages); this table keeps only the admin's edits. Every row stored
-- before 2026-12-11 was a seed copy (checked against the shipped texts): the same text, an older one that hid a
-- later change, or a key the app no longer has. None was an admin edit.
DELETE FROM "ui_messages" WHERE "updated_at" < '2026-12-11';--> statement-breakpoint
-- Settings an earlier release defined and nothing reads.
DELETE FROM "setting_definitions" WHERE "key" IN ('lesson.manualAdvance', 'gamification.dailyGoalLessons', 'display.fontPreference', 'lesson.repeatPolicy', 'games.defaultMode', 'games.defaultDifficulty');--> statement-breakpoint
DELETE FROM "settings" WHERE "key" IN ('lesson.manualAdvance', 'gamification.dailyGoalLessons', 'display.fontPreference', 'lesson.repeatPolicy', 'games.defaultMode', 'games.defaultDifficulty');--> statement-breakpoint
-- A game with no screen (shown as "coming soon") and a badge whose rule the app cannot check; not in the seed.
DELETE FROM "games" WHERE "key" = 'riddles';--> statement-breakpoint
DELETE FROM "badges" WHERE "key" = 'albayan-genius' AND NOT EXISTS (SELECT 1 FROM "student_badges" WHERE "badge_key" = 'albayan-genius');--> statement-breakpoint
-- Empty cheers the lesson screen skips.
DELETE FROM "feedback_messages" WHERE btrim("text") = '';
