# Database

Postgres on Supabase, defined in `src/db/schema/*.ts` (Drizzle) and migrated from `db/migrations/`. Checked against the
code on 2026-12-24.

## Rules the schema follows

- **Entities hold no display text.** What people read is in `*_i18n` tables, one row per entity and language. Admin messages
  to teachers are the exception: their two languages are columns.
- **No HTML in content.** A word is an `items` row with ordered `item_segments`, each with a teaching role. Pages 8 to 95 also
  keep the dataset's own card in `items.card`, which is what draws them.
- **Points are data.** They live in `scoring_profiles`, versioned; a session keeps the profile it was scored with.
- **Registries are tables:** card types, games, roles, badges, avatars, setting definitions.
- **Uploads are safe to repeat.** `client_session_id`, `client_event_id` and `device_profile_id` are unique.
- **Row Level Security is on for every table, with no policies.** Only the server reads and writes; it checks
  permissions in code.

## Tables

| Group | Tables |
|---|---|
| Platform | `locales`, `ui_messages`, `setting_definitions`, `settings` |
| Theme | `themes`, `design_tokens`, `fonts`, `semantic_roles` (+i18n), `pill_palettes` |
| Book | `books`, `stages`, `units`, `lessons`, `lesson_sections`, `card_types`, `assets` (all +i18n), `items`, `item_segments`, `content_revisions` |
| Scoring and games | `scoring_profiles`, `games` (+i18n), `feedback_messages` |
| People | `roles` (+i18n), `permissions`, `role_permissions`, `profiles`, `avatars`, `avatar_colors`, `students`, `classrooms`, `classroom_members`, `teacher_pens`, `pin_misses` |
| Progress | `sessions`, `attempts`, `lesson_records`, `mistake_bank`, `xp_ledger`, `badges` (+i18n), `student_badges`, `streaks`, `effort_days`, `album_words`, `teacher_notes` |
| Homework | `homework`, `homework_recordings` |
| Teachers and use | `teacher_days`, `tool_days`, `teacher_cards`, `teacher_notices`, `teacher_notice_deliveries` |
| Problem reports | `issue_reports` |

```
books ─< stages ─< units ─< lessons (one printed page) ─< lesson_sections ─< items ─< item_segments
```

A `students` row is one learner the server knows: a teacher's reader (`kept_by_profile_id`), a class student (`username` and
`pin_hash`), or a learner's own account (`profile_id`). It also holds what follows them between devices: settings, half-read
challenges, placement result and best game rounds.

Files are not in the database: homework recordings and report screenshots are in private Supabase Storage buckets, and
their rows keep the path.

## Settings

`setting_definitions` declares each setting: type, limits, default, and who may set it. The most specific value wins:

device → student → classroom → teacher → platform → the definition's default

A classroom may lock settings (`class.locked`); hidden games add up across classes. While classes are off for the site,
class values are ignored.

## What is read from the files, not the database

- **Interface texts** ship in `seed/ui-messages/{ar,en}.json`. `ui_messages` holds only texts an admin edited, so it is
  normally empty.
- **New settings and games** in `seed/settings.json` and `seed/games.json` work as soon as they are published, even before the
  database has them.
- **Rule slides, letter shapes, sounds, motion, icons, characters, memory pictures and the guide** are read only from `seed/`.
- **Card recordings** are in `public/card-audio` (see the end of this page).

## Commands

| Command | Does |
|---|---|
| `pnpm db:local` | Creates or updates the local PGlite database, with sample people |
| `pnpm db:generate` | Writes a migration from a schema change |
| `pnpm db:migrate` | Applies migrations |
| `pnpm db:seed` | Loads the defaults |
| `pnpm db:seed:content` | The same, and the book; pages already there are skipped |
| `pnpm book:sync` | Shows how the stored book differs from `seed/content`; `--apply` writes it |

Seeding is safe to repeat: it keeps the colours, points, badges and platform settings an admin changed. It does refresh
setting definitions, languages and fonts from the files, gives roles back their shipped permissions, and switches off games and badges no longer in them.

**Which database a command reaches.** `db:migrate` and the two `db:seed` commands read `.env` only. `book:sync` and `db:local`
read `.env.local` first, then `.env`. `DATABASE_URL_DIRECT` wins over `DATABASE_URL` wherever both are set (not in `db:local`).

Commands that reach the live database change it for everyone. Look at what `pnpm book:sync` prints before adding `--apply`.
After a change made outside the site, visitors see it within 6 hours or at the next publish.

## Book content

`seed/content/` holds `book.json` (stages and topics) and one file per page.

- **Pages 8 to 95** come from [nur-albayan-dataset](https://github.com/kamalyaser31/nur-albayan-dataset), taken as they are.
  Corrections belong there, not here. The one change made here is to the drawing code: the import patches `nur-bayan.js`
  (`scripts/book/nur-bayan-patch.ts`), so that file does not match `checksums.txt`, and the import stops if a new release no
  longer fits the patch.
- **Pages 1 to 7** are not in the dataset. Their files are this project's own, drawn by the site itself.
- **Printed page scans** are in `public/book-pages`, and picture-word photos in `seed/images`.

For a new dataset release:

```bash
NUR_DATASET_DIR=<dataset folder> pnpm book:import-dataset   # refreshes seed/content and public/nur-bayan
pnpm book:sync                                              # shows the difference
pnpm book:sync --apply                                      # updates the stored book
```

**Before `--apply`:** items keep their ids by position. An item or section that was removed, or a section whose kind changed, is
deleted together with learners' history for it (`attempts`, `mistake_bank`, `album_words`).

## Card recordings

A recording is one MP3 in `public/card-audio`, named by the dataset's id of its card: page, row, item. For example
`p010-r01-i1.mp3` is page 10, row 1, item 1. The card's id is `items.card.id`, also in `seed/content/pages`.

- **Names are strict:** small letters, `.mp3`, and an id the book has. Any other file or folder there fails `pnpm test`
  (`tests/card-audio.test.ts`), and the site ignores it.
- **A new file shows only after a build:** `next.config.ts` lists the folder at build time. Commit the file, then publish.
- **A replaced file** keeps its name; its address carries a hash of the content, so browsers fetch the new one.
- A card without a recording simply has no Listen button.
