<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Nur Al-Bayan

- Start with `README.md`, then `docs/architecture.md`: section 3 says where things live, section 9 holds the working rules. The
  code is the reference; when you change behaviour, change its document and the teacher guide (`seed/guide`, both languages).
- Before pushing: `pnpm lint`, `pnpm typecheck`, `pnpm check:hardcoded`, `pnpm test`. CI runs only on pull requests and on `main`.
- Interface texts go in `seed/ui-messages/{ar,en}.json`, both together. No colours or Arabic text in `src/`.
- Import links from `@/components/app/link`, never `next/link`. Do not run Prettier on `src/app/book.css`.
- Never edit `public/nur-bayan` by hand: it comes from the dataset (`docs/schema.md`).
- **Whatever reaches `main` is published:** Hostinger builds and deploys every push to it by itself. Work on another branch, and
  merge into `main` only when the owner asks to publish. Apply a new migration to the database before merging
  (`docs/hostinger.md`).
- `pnpm build` must stay a webpack build: Hostinger's servers cannot run Turbopack.
- Never commit or print keys, homework links or students' data.
