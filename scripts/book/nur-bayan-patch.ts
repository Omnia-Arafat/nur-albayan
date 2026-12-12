/**
 * Fixes the site applies to nur-bayan.js after copying it from nur-albayan-dataset (see import-dataset.ts), until
 * the dataset ships them itself. Each fix is a plain text replacement; a fix already in the package is skipped.
 *
 * Paint order: the package painted a word's glyphs in visual order (left to right), so in a right-to-left word the
 * first letter was painted last, on top. A letter's joining stroke runs over the start of the next letter, so in a
 * word coloured letter by letter the first letter hid part of the next (the tooth of ب in خُبِزَ, p. 20). Glyphs are
 * now painted in reading order, each letter over the joining stroke of the one before, and every mark last, over all
 * letters. A word in one colour looks the same either way.
 */
const PAINT_FROM = `    for (const g of glyphs) {
      const d = glyphPath(f, g.gid);`;
const PAINT_TO = `    // Site fix (scripts/book/nur-bayan-patch.ts): letters in reading order, then the marks over them.
    const isMark = (g) => /\\p{M}/u.test(text[g.cl] || "");
    const painted = [...glyphs].sort((a, b) => isMark(a) - isMark(b) || a.cl - b.cl);
    for (const g of painted) {
      const d = glyphPath(f, g.gid);`;

export function patchNurBayan(src: string): string {
  if (src.includes(PAINT_TO)) return src;
  const at = src.indexOf(PAINT_FROM);
  if (at < 0 || src.indexOf(PAINT_FROM, at + 1) >= 0)
    throw new Error("nur-bayan.js changed: the paint-order fix no longer applies; check it by hand.");
  return src.replace(PAINT_FROM, PAINT_TO);
}
