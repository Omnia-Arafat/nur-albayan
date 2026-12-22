import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * When an administrator last changed the site, kept in a file beside the server's own cache. Next remembers that a
 * kept answer was cleared only while the server runs, and Hostinger stops an idle one: without this, an answer from
 * before the change would come back after a restart. Every server process on the machine reads the same file.
 * On Vercel the folder cannot be written, and is not needed: its cache remembers a clearing by itself.
 */
const file = () => join(process.cwd(), ".next", "cache", "nb-site-stamp");

/** The stamp of the last change; "0" when nothing was changed since this build was put up. */
export function siteStamp(): string {
  try {
    return readFileSync(file(), "utf8") || "0";
  } catch {
    return "0";
  }
}

/** Marks a change: whatever was kept before it is not used again. */
export function stampSite() {
  try {
    mkdirSync(dirname(file()), { recursive: true });
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // Written beside it and put in place in one step, so another process never reads half a stamp.
    writeFileSync(`${file()}.${stamp}`, stamp);
    renameSync(`${file()}.${stamp}`, file());
  } catch (err) {
    if (!process.env.VERCEL) console.error("The site's change stamp could not be written", err);
  }
}
