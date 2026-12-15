/**
 * One-time import of nur-albayan-dataset (https://github.com/kamalyaser31/nur-albayan-dataset):
 * the checked text and colours of book pages 8 to 95, and nur-bayan, the package that draws them.
 *   NUR_DATASET_DIR=<dataset folder> pnpm book:import-dataset
 *
 * - public/nur-bayan/: the dataset's nur-bayan/ folder copied as it is (code, stylesheet, fonts, pages).
 * - seed/content/pages/NNN.json: sections and items replaced by the dataset's; each item keeps the dataset card
 *   in `card`, from which the lesson and the book draw it. Titles, notes, stages, rules and games stay as they were.
 * Pages 1 to 7 are not in the dataset and are left untouched.
 */
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { stripTashkeel } from "../../src/modules/book/text";
import { patchNurBayan } from "./nur-bayan-patch";

type Colour = [number, "base" | "mark", string];
type Card = {
  id: string;
  row: number;
  script: "uthmani" | "imlaei";
  text: string;
  pill?: string;
  colours: Colour[];
  cells?: [number, number][];
  picture?: string;
  [key: string]: unknown;
};
type DatasetSection = { kind: string; options: Record<string, string>; cards: Card[] };
type DatasetPage = { page: number; script: string; check: string; header: Record<string, unknown>; sections: DatasetSection[] };

const dataset = process.env.NUR_DATASET_DIR;
const pkg = dataset && join(dataset, "nur-bayan");
if (!pkg || !existsSync(join(pkg, "nur-bayan.js"))) throw new Error("Set NUR_DATASET_DIR to the dataset folder.");

const site = process.cwd();
const out = join(site, "public", "nur-bayan");
rmSync(out, { recursive: true, force: true });
cpSync(pkg, out, { recursive: true });
// The site's fixes to the drawing code (checksums.txt keeps the dataset's own, unpatched sums).
writeFileSync(join(out, "nur-bayan.js"), patchNurBayan(readFileSync(join(out, "nur-bayan.js"), "utf8")));

// ---- Content
const ROLE: Record<string, string> = { red: "target", blue: "contrast", ink: "base" };
const roleOf = (colour: string) => ROLE[colour] ?? "secondary";

/** Segments for the games, search and mistake bank: runs of one teaching colour, split at the card's cells. */
function segmentsOf(card: Card) {
  const chars = Array.from(card.text);
  const colour: string[] = [];
  const kind: string[] = [];
  for (const [i, k, c] of card.colours) {
    colour[i] = c;
    kind[i] = k;
  }
  // A mark belongs to its letter's run; an uncoloured space joins the run it sits in.
  const roles: string[] = [];
  let current = "ink";
  chars.forEach((_, i) => {
    if (kind[i] !== "mark" && colour[i]) current = colour[i];
    roles.push(roleOf(current));
  });
  const cellEnds = new Set((card.cells ?? []).slice(0, -1).map(([, b]) => b));
  const segments: { text: string; role: string; cellBreakAfter?: boolean }[] = [];
  let start = 0;
  for (let i = 1; i <= chars.length; i++) {
    const cut = i === chars.length || cellEnds.has(i) || (roles[i] !== roles[i - 1] && kind[i] !== "mark");
    if (!cut) continue;
    const text = chars.slice(start, i).join("");
    if (text.trim()) {
      const seg: { text: string; role: string; cellBreakAfter?: boolean } = { text, role: roles[start] };
      if (cellEnds.has(i)) seg.cellBreakAfter = true;
      segments.push(seg);
    } else if (segments.length) {
      segments[segments.length - 1].text += text;
    }
    start = i;
  }
  return segments;
}

const pagesDir = join(site, "seed", "content", "pages");
let pages = 0;
let cards = 0;
for (const file of readdirSync(join(pkg, "pages")).filter((f) => f.endsWith(".json")).sort()) {
  const page: DatasetPage = JSON.parse(readFileSync(join(pkg, "pages", file), "utf8").trimStart()); // trimStart drops a BOM
  const target = join(pagesDir, `${String(page.page).padStart(3, "0")}.json`);
  const lesson = JSON.parse(readFileSync(target, "utf8"));
  // Picture-word cards keep the site's pictures, matched by the word.
  const images = new Map<string, string>();
  for (const sec of lesson.sections) for (const it of sec.items) if (it.image) images.set(it.searchText, it.image);

  lesson.sections = page.sections.map((section) => {
    const firstRow = Math.min(...section.cards.map((c) => c.row));
    const rowColors: string[] = [];
    for (const c of section.cards) rowColors[c.row - firstRow] ??= c.pill ?? "gray";
    const config: Record<string, unknown> = {
      columns: Number(section.options.cols ?? 1),
      rowColors: Array.from(rowColors, (c) => c ?? "gray"),
      nur: { kind: section.kind, options: section.options },
    };
    if (section.options.label) config.label = section.options.label;
    if (section.options.frame) config.frame = section.options.frame;
    return {
      kind: section.kind,
      config,
      items: section.cards.map((card) => {
        const searchText = stripTashkeel(card.text);
        const item: Record<string, unknown> = {
          cardType: "normal",
          script: card.script === "uthmani" ? "uthmani" : "naskh",
          rowBand: card.row - firstRow,
          searchText,
          segments: segmentsOf(card),
          card,
        };
        if (section.options.drill === "no") item.drillable = false;
        if (images.has(searchText)) item.image = images.get(searchText);
        return item;
      }),
    };
  });
  lesson.nur = { page: page.page, script: page.script, check: page.check, header: page.header };
  writeFileSync(target, JSON.stringify(lesson, null, 2) + "\n");
  pages++;
  cards += page.sections.reduce((n, s) => n + s.cards.length, 0);
}
console.log(`public/nur-bayan copied; seed/content: ${pages} pages, ${cards} cards from the dataset.`);
