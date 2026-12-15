/**
 * Takes a full-page screenshot of every page of the site, on a desktop and a phone screen, for visual review.
 *
 *   pnpm dev                                  # the local site, with its sample admin, teacher and classes
 *   node scripts/screenshots.cjs              # English, into screenshots/
 *   BASE=http://localhost:3460 LOCALE=ar OUT=shots node scripts/screenshots.cjs
 *
 * Pages are seen as three people: a visitor (the learner's pages), the sample teacher and the sample admin. The
 * teacher and admin sign in with the local sign-in cookie, which only a local dev server accepts. Pages that need an
 * id (a game, a student, a book page's worksheet) are found by following the site's own links, so new pages of those
 * kinds are picked up without editing this list. Writes one JPEG per page and screen, and manifest.json listing them.
 *
 * Needs Playwright with a Chromium (`require("playwright")`).
 */
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = (process.env.BASE || "http://localhost:3000").replace(/\/$/, "");
const LOCALE = process.env.LOCALE || "en";
const OUT = path.resolve(process.env.OUT || "screenshots");
const BOOK_PAGE = process.env.BOOK_PAGE || "6";
const ADMIN = "00000000-0000-4000-8000-00000000a001";
const TEACHER = "00000000-0000-4000-8000-00000000a002";

const SCREENS = [
  { key: "desktop", viewport: { width: 1280, height: 900 } },
  { key: "phone", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

/** What each person looks at. `find` collects more paths from links on a page; `act` puts a page in a state first. */
const PLAN = {
  visitor: {
    cookie: null,
    pages: [
      ["Book pages", "/cards"],
      [`Book page ${BOOK_PAGE}: menu`, `/cards/${BOOK_PAGE}`],
      [`Book page ${BOOK_PAGE}: full page`, `/cards/${BOOK_PAGE}?view=page`],
      [`Book page ${BOOK_PAGE}: card by card`, `/cards/${BOOK_PAGE}`, { act: "challenge" }],
      ["Word games", "/games"],
      ["My words", "/words"],
      ["My words: learned", "/words?part=learned"],
      ["Badges", "/badges"],
      ["Certificate", "/badges/certificate/1"],
      ["My profile", "/profile"],
      ["My profile: settings", "/profile?part=settings"],
      ["Placement test", "/placement"],
      ["Placement test: a question", "/placement", { act: "placement" }],
      ["User guide", "/guide"],
      ["Credits", "/credits"],
      ["Sign in", "/sign-in"],
      ["Page not found", "/no-such-page"],
    ],
    find: [
      { from: "/games", match: /\/games\/[^/?#]+$/, title: (p) => `Game: ${p.split("/").pop()}` },
      {
        from: `/cards/${BOOK_PAGE}`,
        match: new RegExp(`/cards/${BOOK_PAGE}/(worksheet|shapes)$`),
        title: (p) => `Book page ${BOOK_PAGE}: ${p.split("/").pop()}`,
      },
    ],
  },
  teacher: {
    cookie: TEACHER,
    pages: [
      ["Teacher: my students", "/teacher"],
      ["Teacher: classes", "/teacher/classes"],
      ["Teacher: homework", "/teacher/homework"],
      ["Teacher: settings", "/teacher/settings"],
      [`Teacher: book page ${BOOK_PAGE}`, `/cards/${BOOK_PAGE}`],
    ],
    find: [{ from: "/teacher", match: /\/teacher\/students\/[^/?#]+$/, title: () => "Teacher: a student's report", one: true }],
  },
  admin: {
    cookie: ADMIN,
    pages: [
      ["Admin: overview", "/admin/overview"],
      ["Admin: users and roles", "/admin/people"],
      ["Admin: teachers", "/admin/teachers"],
      ["Admin: tool usage", "/admin/usage"],
      ["Admin: messages to teachers", "/admin/notices"],
      ["Admin: problem reports", "/admin/issues"],
      ["Admin: interface texts", "/admin/texts"],
      ["Admin: badges and levels", "/admin/rewards"],
      ["Admin: book colours", "/admin/design"],
      ["Admin: platform settings", "/admin/settings"],
    ],
    find: [],
  },
};

const ACTS = {
  // Opens "card by card" from the book page's menu.
  async challenge(page) {
    const tile = page.locator(".nb-cards-tile-main").first();
    await tile.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".nb-focus-btns", { timeout: 10000 });
  },
  // Starts the placement test.
  async placement(page) {
    const start = page.locator(".nb-placement-intro .nb-btn-ok").first();
    await start.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".nb-focus-btns", { timeout: 10000 });
  },
};

const url = (p) => `${BASE}/${LOCALE}${p}`;
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  // Entrance animations finish before the picture is taken.
  await page.waitForTimeout(700);
}

async function linksOn(page, from, match) {
  await page.goto(url(from), { waitUntil: "domcontentloaded" });
  await settle(page);
  const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => new URL(a.href).pathname));
  const prefix = `/${LOCALE}`;
  return [...new Set(hrefs.filter((h) => h.startsWith(prefix)).map((h) => h.slice(prefix.length)))].filter((h) =>
    match.test(h),
  );
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const shots = [];
  const problems = [];
  for (const [who, plan] of Object.entries(PLAN)) {
    for (const screen of SCREENS) {
      const context = await browser.newContext({
        viewport: screen.viewport,
        isMobile: screen.isMobile,
        hasTouch: screen.hasTouch,
        deviceScaleFactor: 1,
        colorScheme: "light",
        reducedMotion: "reduce",
      });
      if (plan.cookie) await context.addCookies([{ name: "nb-local-profile", value: plan.cookie, url: BASE }]);
      const page = await context.newPage();
      page.on("pageerror", (e) => problems.push(`${who}/${screen.key} ${page.url()}: ${e.message}`));

      const list = [...plan.pages];
      for (const f of plan.find) {
        const found = await linksOn(page, f.from, f.match);
        for (const p of f.one ? found.slice(0, 1) : found) list.push([f.title(p), p]);
      }
      for (const [title, p, opts = {}] of list) {
        const file = `${slug(title)}-${screen.key}.jpg`;
        try {
          const res = await page.goto(url(p), { waitUntil: "domcontentloaded" });
          await settle(page);
          if (opts.act) {
            await ACTS[opts.act](page);
            await settle(page);
          }
          await page.screenshot({ path: path.join(OUT, file), fullPage: true, type: "jpeg", quality: 80 });
          const finalPath = new URL(page.url()).pathname + new URL(page.url()).search;
          shots.push({ title, who, screen: screen.key, path: p, shown: finalPath, status: res?.status() ?? 0, file });
          console.log(`${screen.key.padEnd(7)} ${who.padEnd(7)} ${String(res?.status()).padEnd(3)} ${title}`);
        } catch (e) {
          problems.push(`${who}/${screen.key} ${title}: ${e.message.split("\n")[0]}`);
        }
      }
      await context.close();
    }
  }
  await browser.close();
  const manifest = { base: BASE, locale: LOCALE, takenAt: new Date().toISOString(), shots, problems };
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`\n${shots.length} screenshots in ${OUT}`);
  if (problems.length) console.log(`Problems:\n${problems.join("\n")}`);
})();
