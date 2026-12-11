/**
 * Which wording of a message fits a count. A key may carry forms beside its plain text: key.one and key.two for
 * exactly one or two ("one word", the Arabic dual), then the locale's plural category: in Arabic key.few for 3-10
 * (plural noun) and key.many for 11-99 (singular noun), and key.zero for none. Arabic 100, 101, 102... (category "other") also take the
 * singular, so they reuse key.many. With no fitting form the plain key is used.
 */

/** A count given as a number or already written in the locale's digits ("١٥" and "15" are both 15); else NaN. */
export const count = (n: unknown): number => {
  if (typeof n === "number") return n;
  if (typeof n !== "string") return NaN;
  // Arabic-Indic (U+0660) and Eastern Arabic-Indic (U+06F0) digits read as 0-9; separators are dropped.
  let digits = "";
  for (const ch of n) {
    const c = ch.charCodeAt(0);
    if (c >= 0x30 && c <= 0x39) digits += ch;
    else if (c >= 0x660 && c <= 0x669) digits += c - 0x660;
    else if (c >= 0x6f0 && c <= 0x6f9) digits += c - 0x6f0;
  }
  return digits ? Number(digits) : NaN;
};

export const pluralKey = (key: string, n: unknown, rules: Intl.PluralRules, has: (key: string) => boolean) => {
  const c = count(n);
  if (!Number.isFinite(c)) return key;
  const cat = rules.select(c);
  // Only these forms count: a key such as report.kind.other is a message of its own, not a plural form.
  const tries = [c === 1 ? "one" : c === 2 ? "two" : null, cat === "zero" || cat === "few" || cat === "many" ? cat : null];
  // Arabic 100, 101, 102... ("other") take the singular of 11-99; languages without a "many" form keep the plain key.
  if (cat === "other" && rules.resolvedOptions().pluralCategories.includes("many")) tries.push("many");
  for (const s of tries) if (s && has(`${key}.${s}`)) return `${key}.${s}`;
  return key;
};
