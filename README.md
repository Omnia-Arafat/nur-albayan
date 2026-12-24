# Nur Al-Bayan

The *Nur Al-Bayan* reading and Quran book as a gamified web app in Arabic and English. Every page of the book is a
lesson with points, stars, games and a practice box, in the book's own look. The site is made for teachers: a teacher
picks a student, the child reads aloud, and the teacher marks each card. The site can be read
without an account, unless the admin closes lessons or games to guests.

Live site: https://nur-albayan.kamalyaser.com

## Documents

| Document | What it holds |
|---|---|
| [docs/architecture.md](docs/architecture.md) | How the project is built today, where things live, the rules it follows, and deferred ideas |
| [docs/schema.md](docs/schema.md) | The database: tables, settings, seed, migrations and book content |
| [docs/admin.md](docs/admin.md) | What each admin screen does, and its limits (in Arabic) |
| [docs/gamification.md](docs/gamification.md) | Points, stars, the practice box, levels, badges and games as they work now |
| [docs/design-system.md](docs/design-system.md) | The printed book's look, and how the site carries it |
| [docs/hostinger.md](docs/hostinger.md) | Hosting and publishing (in Arabic) |
| [seed/guide/ar.md](seed/guide/ar.md), [seed/guide/en.md](seed/guide/en.md) | The teacher guide, shown on the site itself |

The code is the reference. When a document and the code disagree, the document is wrong: fix it in the same change.

## Stack

Next.js 16 (App Router, TypeScript), React 19, Tailwind CSS 4 on design-token variables, Drizzle ORM, Supabase
(Postgres, Auth, Storage), Zod 4, Vitest. Node 22.1 or newer, pnpm 10.

## Working on it locally

No Supabase project is needed: a local database (PGlite) runs in a folder.

```bash
pnpm install
echo 'DATABASE_URL=pglite:.data/pglite' > .env.local
pnpm db:local               # creates and fills the local database, with sample people
pnpm dev                    # then /ar/sign-in offers the sample admin and teacher
```

With a real Supabase project, copy `.env.example` to `.env` and fill it in. Delete the optional lines you leave blank (a
blank value is not the same as a missing one), and remove the local `.env.local`, which would win over `.env`. Then run
`pnpm db:migrate` and `pnpm db:seed:content` (the defaults and the book) in place of `pnpm db:local`.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm check:hardcoded && pnpm test && pnpm build
```

`pnpm test` applies the migrations and the seed to an in-memory Postgres, so it needs no database. `pnpm build` does need
`DATABASE_URL`; the local database is enough.
`pnpm check:hardcoded` fails when colours or Arabic text appear in `src/`: they belong in `seed/`.

## Screenshots of every page

With `pnpm dev` running on the local database, this takes each page on a desktop and a phone, as a visitor and as the sample
teacher, into `screenshots/`. It needs Playwright with Chromium, which is not among the project's packages.

```bash
BASE=http://localhost:3000 LOCALE=ar node scripts/screenshots.mjs
```
