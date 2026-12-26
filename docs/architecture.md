# Architecture

How the project is built today (checked against the code on 2026-12-26). The first plan, from October 2026, is in this
file's git history.

## 1. What the site is

| Principle | In practice |
|---|---|
| The whole book | The 95 printed pages are lessons made of structured data, not pictures or HTML |
| The teacher is the judge | No speech recognition. The child reads aloud, and an adult marks "Correct" or "Try again" |
| Teacher first | The interface is made for a teacher reading with a student. Every new account is a teacher's |
| An account is optional in the code | Lessons, games and the rest open to visitors by default. The admin can close each to guests (`guests.*` settings); a visitor is then sent to sign in and back |
| The book's rules stand | Its order, full tashkeel, Uthmani script and teaching colours (see [design-system.md](./design-system.md)) |
| Two languages | Arabic (RTL) and English (LTR), under `/ar` and `/en` |
| Nothing hardcoded | Colours, texts, points, games and settings are data. `pnpm check:hardcoded` guards colours and Arabic text |
| Everyone can use it | Every screen works with the keyboard and a screen reader |

## 2. Shape

One Next.js app, one database, one deployable.

```
Browser ── the device's own progress (localStorage) · offline worker (public/sw.js)
   │
   ▼
src/proxy.ts            request limits, and keeps the Supabase session fresh
   │
   ├── src/app/[locale]     pages (Server Components read the modules directly)
   └── src/app/api/v1       JSON API for everything the browser asks for later
             │
             ▼
src/modules/*           the logic: scoring, progress, homework, settings, auth …
             │
             ▼
src/db (Drizzle) ─────► Supabase Postgres
src/lib/supabase ─────► Supabase Auth, Storage (homework recordings, report screenshots)
```

| Layer | Choice |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript. It differs from older versions: read `node_modules/next/dist/docs` first |
| Styling | `src/app/book.css` on `--nb-*` variables, with Tailwind CSS 4 utilities on the same variables |
| Database | Supabase Postgres through Drizzle and `pg`; PGlite for local work and tests |
| Validation | Zod 4, for API bodies and the seed files |
| Drawing the book's words | `public/nur-bayan`, the package of nur-albayan-dataset |
| Tests | Vitest, with PGlite for what touches the database |
| Hosting | Hostinger, as a Node.js app ([hostinger.md](./hostinger.md)). `vercel.json` and the Vercel branches in the code only keep the option open. The old addresses on Vercel (`nur-albayan.vercel.app`, `nur-albayan-quran20.vercel.app`) send every visitor to the Hostinger address with a temporary redirect, defined in `vercel.json`. Vercel's edge answers it without starting the app, so it takes no function time |

There is no client state library, animation library or i18n library: these are small modules of the project's own.

## 3. Where things live

```
src/app/[locale]/(learn)/   cards, lesson, games, words, review, badges, placement, profile, settings, guide …
src/app/[locale]/(staff)/   teacher/ (students, homework, classes, settings) and admin/
src/app/[locale]/hw/        a homework's page, opened from its link
src/app/api/v1/             the API, one folder per address
src/components/app/         site-wide parts: header, teaching tools, timer, tours, sync, offline, keys
src/components/book/        the book's look: words, pills, icons, dialogs, controls
src/components/screens/     one file per learner screen or game
src/components/staff/       teacher and admin screens
src/modules/<name>/         logic, by subject (below)
src/db/schema/              tables; src/db/seed/ loads seed/
src/lib/                    API helpers, request limits, Supabase client
db/migrations/              SQL migrations
seed/                       default data, texts, the guide, the book's content and pictures
public/                     nur-bayan, fonts, page scans, card recordings, game pictures, the offline worker
scripts/                    seeding, the local database, checks, book import and sync, screenshots
tests/                      tests; a few stand beside the module they test
```

| Module | Holds |
|---|---|
| `scoring` | Points, stars, records and mastery, as pure functions used by the browser and the server |
| `progress` | The device's profiles, saving them to an account, sessions, levels, placement |
| `content`, `book`, `shapes`, `guide` | Lessons, card recordings, rule slides, text helpers, letter shapes, the guide |
| `games` | Boards, computer players, word search, rewards, which games have a screen |
| `homework` | Homework links, recordings, review |
| `classroom`, `teachers`, `people` | Students and classes, reports, notes; teachers' facts; accounts |
| `teach` | Teaching tools and the class timer |
| `settings`, `catalog`, `theme`, `i18n`, `sound` | Settings, registries, colours and icons, texts, sounds |
| `auth` | Who is signed in and what they may do |
| `site` | What every visitor sees alike, kept on the server |
| `usage`, `issues`, `onboarding`, `keyboard`, `admin` | Use counts, problem reports, tours, shortcuts, the admin's overview and texts |

The API in `src/app/api/v1`, by its first folder:

| Folder | Serves |
|---|---|
| `lessons`, `words`, `catalog`, `theme`, `messages`, `locales` | What everyone sees alike: the book, words, registries, colours and texts |
| `auth` | Signing in and out, for accounts and class students |
| `me` | The signed-in person: `boot`, progress, readers, defaults, tools, notices |
| `classrooms` | A teacher's classes and students: grading sessions, notes, settings, progress |
| `homework` | Making homework; and, under a homework's token, recording, sending and review |
| `admin` | The admin's screens ([admin.md](./admin.md)) |
| `placement`, `usage`, `issues` | The placement test, use counts, problem reports |

## 4. People and access

Roles are `admin`, `teacher` and `student`; what each may do is in `role_permissions`. API routes check a permission with
`guard("…")` in `src/lib/api.ts`.

- **Teacher:** Google, an email and password, or an emailed link (Supabase Auth). Every new account is a teacher's.
- **Admin:** a confirmed email listed in `ADMIN_EMAILS`, when its account is first made. An account that already exists keeps
  its role until an admin changes it.
- **Class student:** a class code, username and PIN, held in a signed cookie (`AUTH_SECRET`). Only while classes are on.
- **Visitor:** no account; progress stays on the device.
- **A homework link** is itself the key: whoever holds it can open that homework, and nothing else.

Classes can be switched off for the whole site (`site.classes`), and each teacher chooses whether to use them
(`teacher.classes`, off by default). Without classes, a teacher's students are the readers kept in their account.

The browser never reads the database directly. Row Level Security is on for every table with no policies, so
Supabase's public keys open none of them.

## 5. Progress

1. **On the device first.** Each reader is a profile in `localStorage` (`modules/progress/local.ts`), with their records,
   practice box, badges, word album and half-read challenges.
2. **Then the account.** `components/app/sync.tsx` saves the profile at most every 30 seconds while it changes (and at once
   when the page is hidden or left), and brings the account's copy to other devices. A teacher's account keeps all of their readers; a learner's keeps one.
3. **Merging keeps the better value,** so sending the same device twice loses and doubles nothing. The
   exceptions: settings, picture and half-read challenges take the newest copy, and what a teacher cleared is cleared on the
   device too.
4. **Sessions a teacher marks for a class student** are stored read by read (`sessions`, `attempts`) and scored on the
   server with the same engine.
5. **Signing out** saves the teacher's students to the account, then removes them from the device. One whose saving
   failed stays.

## 6. Homework

A teacher makes a homework from a lesson and sends its link. It asks for the page's challenge, a word game, a recording
of the whole page (up to 5 minutes), or a recording of each card (up to 30 seconds).

Recordings are children's voices, so they are private:

- They go straight from the browser to a private storage bucket through a signed link, and are heard through a link that
  lasts 10 minutes.
- The homework link is the only key to them: the teacher and anyone who has the link can hear them, and the recording screen
  says so (`record.privacy`). Treat links as private.
- They can no longer be opened 15 days after the homework was made (`HOMEWORK_AUDIO_DAYS`). No scheduled job deletes the files:
  expired ones go a few at a time, when a later homework is made or a recorded one is opened.

Recording needs `SUPABASE_SERVICE_ROLE_KEY` on the server; without it, recorded homework is not offered.
The local database keeps the files in `.data/homework-audio` instead.

## 7. Little load on the database

Supabase's free plan sends out 5 GB a month and its session pooler takes 15 connections. Therefore:

- **What everyone sees alike** (book, texts, registries, theme, site settings) is read once and kept for 6 hours
  (`modules/site/cached.ts`). An admin's change on the site clears it at once, also across a restart (`stamp.ts`), except for
  the book's lessons: no screen edits them, so a change to them shows within 6 hours or at the next publish.
- **Links load nothing in advance.** Use `@/components/app/link`, never `next/link`; the lint enforces it.
- **`GET /api/v1/me/boot`** answers a page's first questions about the visitor in one request.
- **Each server holds at most 3 connections** (`DATABASE_POOL_MAX`; leave it out rather than blank).
- **Saving progress reads almost nothing back.** `claimDeviceProgress` puts records, words, badges and the album in with one
  statement each, joined to the book's tables inside the database (`jsonb_to_recordset`), so only a count comes out.
  Half-read challenges (`students.drafts`, the heaviest column, tens of kilobytes) are merged inside the database by
  one UPDATE that does what `mergeDrafts` does, and are never read on a save. `progressSnapshot` asks only for the
  columns the device's shape needs.
- **The sync asks little** (`components/app/sync-gate.ts`): the first change starts a 30-second wait that later changes do
  not push back; a profile identical to the last one sent is not sent again; and one answer of `GET /api/v1/me/readers`
  (every kept reader's whole record) serves the whole page for 5 minutes, asked again only for a reader it does not know.
  A reader whose merged copy holds nothing the account lacks is not sent at all (`sameAsAccount`).
- **Sessions are checked by their signature** (`getClaims` in `src/proxy.ts`), with no call to Supabase Auth; an expired
  token is still refreshed. Only the admin's pages and API ask Supabase (`getUser`), so a session ended elsewhere is
  caught there at once; elsewhere it holds until its token expires (an hour at most). A disabled account is shut out at
  once everywhere, since `getViewer` reads its status on each request.
- **Use counts go in one report every 10 minutes**, when the page is left, or when it is hidden at least 2 minutes after
  the last report. Counts not yet sent wait on the device, one entry per tab (`components/app/usage-store.ts`); a tab
  silent for 10 minutes has its counts taken by the next one, and they are never counted twice.

Keep it so: ask for one combined query rather than several, and never read lists for every visitor.

## 8. Offline

`public/sw.js` keeps built files, and the learner pages, page scans and public book data that were opened. "Save the book on
this device" adds every lesson and the game screens, but not the scans. Card recordings and `public/nur-bayan` are not kept by
the worker; without that package, the site's own drawing of the words shows. Sign-in, dashboards and personal answers are never stored. Progress is saved to the
account once the connection returns.

## 9. Working rules

- Read the code before a document; when you change behaviour, change its document and the teacher guide (`seed/guide`) too.
- Interface texts go in `seed/ui-messages/{ar,en}.json`, both languages together.
- Never edit `public/nur-bayan` or the book's words by hand: they come from the dataset, with one patch
  ([schema.md](./schema.md)).
- Schema changes go through `pnpm db:generate`, and the new migration must be applied before the code that needs it is published.
- Keys and passwords stay in the host's environment variables, never in the repository. `.env.example` lists them.
- `.github/workflows/ci.yml` runs every check on pull requests and on pushes to `main` or `master` only, so run the checks
  yourself before pushing to any other branch.

## 10. Deferred

Agreed ideas, not started. Build one only when the owner asks.

**A private MCP connector inside the site** (added 2026-12-24), so the owner can run the site from Claude. It would live
in this Next.js app, on the current hosting with Supabase.

- Ask about a particular student.
- Add a homework.
- Review students' recordings.
- See who has handed in their homework and who has not.
- Sign-in is required: nobody but the owner may reach students' data through it.

To settle before building: the recording screen tells the child who can hear a recording (`record.privacy`): their teacher and
whoever has the link. The connector must either keep to the owner's own students, or that text must first say more.
