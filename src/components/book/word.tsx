import { Fragment } from "react";

import { NurText } from "@/components/book/nur";
import { joinRuns } from "@/modules/book/joining";
import type { NurCard } from "@/modules/content/service";
import { cssVar } from "@/modules/theme/css";

export type Run = { text: string; role: string; cellBreakAfter?: boolean };

/**
 * A word as a screen reader should say it: a cell break (the letter, then its name) is a space, so "ب بَاءْ"
 * is read as two words and not run together as one.
 */
export const spoken = (segments: { text: string; cellBreakAfter?: boolean }[]) =>
  segments
    .map((s, i) => (s.cellBreakAfter && i < segments.length - 1 ? `${s.text} ` : s.text))
    .join("")
    .trim();

/**
 * A word cut into its letters or syllables (the word rows of pp. 8-20 and 42) named as one word: "أَمَرَ", not
 * "أ مَ رَ". Only for word rows: in letter tiles the cells are separate syllables ("زَ زِ زُ") and keep their gaps.
 */
export const wordName = (segments: { text: string; cellBreakAfter?: boolean }[], kind?: string) =>
  kind === "word_rows"
    ? segments
        .map((s, i) => (s.cellBreakAfter && i < segments.length - 1 ? s.text.trimEnd() : s.text))
        .join("")
        .trim()
    : spoken(segments);

/** Harakat, tanween, shadda, sukun and the Qur'anic small marks: everything drawn over or under a letter. */
const MARKS = /([\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u08D3-\u08FF]+)/;

/**
 * A word as the book prints it, each segment in its teaching colour. All runs sit inside one inline span:
 * runs that are separate flex or grid children are shaped one by one and the letters stop joining.
 * `marks` draws every haraka in one book colour (the pages that print black letters with red harakat);
 * `tint` is the book's decorative colour for the plain letters (the alphabet tiles).
 */
/**
 * A card in the dataset's shape built from the site's coloured runs, for words the dataset has no card for (the
 * syllables of guided spelling, the rule slides). The package then shapes it with HarfBuzz and paints each letter
 * and mark in its colour; colouring marks with CSS spans does not work (Chromium paints a mark with its letter) and
 * splitting a word into spans breaks its joining. Colours are the theme's variables, resolved when drawn.
 */
export function runsCard(
  segments: Run[],
  { marks, tint, script = "imlaei" }: { marks?: string; tint?: string; script?: string } = {},
): NurCard {
  const colours: [number, string, string][] = [];
  const cells: [number, number][] = [];
  let text = "";
  let i = 0;
  let cellStart = 0;
  segments.forEach((s, k) => {
    const role = s.role === "base" && tint ? cssVar(`color.${tint}`) : `--nb-role-${s.role}`;
    for (const ch of s.text) {
      // A kashida shows a letter's joining form (بَـ - ـنَ on page 7); one tatweel of the font is a nub, so it is
      // drawn twice, as the dataset's cut-up letters are (see lengthenKashida). Display only.
      for (let k = ch === "\u0640" ? 2 : 1; k > 0; k--) {
        if (/\S/.test(ch)) {
          const mark = MARK.test(ch);
          colours.push([i, mark ? "mark" : "base", mark && marks ? cssVar(`color.${marks}`) : role]);
        }
        text += ch;
        i++;
      }
    }
    if (s.cellBreakAfter && k < segments.length - 1) {
      let end = i;
      while (end > cellStart && /\s/.test(text[end - 1])) end--;
      cells.push([cellStart, end]);
      cellStart = i;
    }
  });
  if (cells.length) cells.push([cellStart, i]);
  return { id: "p000-word", script, text, colours, ...(cells.length > 1 ? { cells } : {}) };
}
const MARK = new RegExp(`^${MARKS.source.slice(1, -2)}$`);

export function Word({
  segments,
  colours = true,
  marks,
  tint,
  card,
  kind = "word_rows",
  script,
  readable,
}: {
  segments: Run[];
  colours?: boolean;
  /** Small words in a list: light book colours are darkened until they read on a pale pill. */
  readable?: boolean;
  marks?: string;
  tint?: string;
  /** The dataset's card, or its id: drawn exactly as the dataset viewer draws it, the segments showing until then. */
  card?: NurCard | string | null;
  /** The card's section kind (word_rows, sentences...), which picks its font as in the viewer. */
  kind?: string;
  /** For a word with no dataset card: "uthmani" draws it in the Mushaf font. */
  script?: "naskh" | "uthmani";
}) {
  if (colours)
    return (
      <NurText
        card={card ?? runsCard(segments, { marks, tint, script: script === "uthmani" ? "uthmani" : "imlaei" })}
        kind={kind}
        readable={readable}
      >
        <WordRuns segments={segments} marks={marks} tint={tint} />
      </NurText>
    );
  return <WordRuns segments={segments} colours={false} />;
}

/**
 * The site's own drawing of a word as spans, shown until the package has drawn it (and, uncoloured, for plain
 * words): fine for uncoloured text, but a coloured mark takes its letter's colour in Chromium.
 */
function WordRuns({
  segments,
  colours = true,
  marks,
  tint,
}: {
  segments: Run[];
  colours?: boolean;
  marks?: string;
  tint?: string;
}) {
  // Letters join only inside one of the book's cells: a cell break (the letter, then its name; the letters
  // of a word spelled out) is a gap, never a joined letter.
  const texts: string[] = [];
  for (let a = 0; a < segments.length; ) {
    let b = a;
    while (b < segments.length - 1 && !segments[b].cellBreakAfter) b++;
    texts.push(...joinRuns(segments.slice(a, b + 1).map((s) => s.text)));
    a = b + 1;
  }
  const colourOf = (role: string) =>
    !colours ? undefined : role === "base" && tint ? tokenVar(`color.${tint}`) : `var(--nb-role-${role})`;
  return (
    <span className="nb-runs" dir="rtl" lang="ar">
      {segments.map((s, i) => (
        <Fragment key={i}>
          <span style={colours ? { color: colourOf(s.role) } : undefined}>
            {colours && marks
              ? texts[i].split(MARKS).map((part, j) =>
                  j % 2 ? (
                    <span key={j} style={{ color: tokenVar(`color.${marks}`) }}>
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )
              : texts[i]}
          </span>
          {s.cellBreakAfter && i < segments.length - 1 && <span className="nb-cell-gap"> </span>}
        </Fragment>
      ))}
    </span>
  );
}

/** Fill and line variables of a pill palette (peach, sky...), for --fill / --line. */
export const pillVars = (palette: string) =>
  ({
    "--fill": `var(${cssVar(`color.pill.${palette}.fill`)})`,
    "--line": `var(${cssVar(`color.pill.${palette}.line`)})`,
  }) as React.CSSProperties;

export const tokenVar = (key: string) => `var(${cssVar(key)})`;

/** The book's word pill. */
/** A pill this size or smaller is a word in a list, read at body-text size. */
const SMALL_PILL = 28;

export function Pill({
  segments,
  palette,
  size,
  script = "naskh",
  as = "span",
  className = "",
  marks,
  tint,
  strip,
  card,
  kind,
  ...rest
}: {
  segments: Run[];
  card?: NurCard | string | null;
  kind?: string;
  /** The letter's forms printed in coloured cells over a picture word, each with its cell colour. */
  strip?: { text: string; colour: string }[];
  palette: string;
  marks?: string;
  tint?: string;
  size?: number;
  script?: "naskh" | "uthmani";
  as?: "span" | "button";
  className?: string;
} & React.HTMLAttributes<HTMLElement>) {
  const Tag = as;
  const style = {
    ...pillVars(palette),
    ...(size ? { "--size": `${size}px` } : {}),
    fontFamily: script === "uthmani" ? "var(--nb-font-quran)" : undefined,
    ...rest.style,
  } as React.CSSProperties;
  return (
    <Tag
      {...rest}
      {...(as === "button" ? { type: "button" as const } : {})}
      className={`nb-pill${as === "button" ? " nb-tr-press" : ""}${strip?.length ? " nb-pill-strip" : ""} ${className}`}
      // A button is named by its label; a plain pill says its word once as hidden text, with the drawing hidden,
      // so a screen reader does not read both the label and the word inside.
      aria-label={as === "button" ? (rest["aria-label"] ?? spoken(segments)) : undefined}
      style={style}
    >
      {as !== "button" && <span className="nb-sr-only">{rest["aria-label"] ?? spoken(segments)}</span>}
      <span className="nb-pill-face" aria-hidden={as === "button" ? undefined : true}>
        {strip?.length && !card ? (
          <span className="nb-strip" dir="rtl" lang="ar">
            {strip.map((c, k) => (
              <span key={k} className="nb-strip-cell" style={{ color: tokenVar(`color.${c.colour}`) }}>
                {c.text}
              </span>
            ))}
          </span>
        ) : null}
        {/* At list sizes the lightest book colours (cyan, orange, green...) are too pale to read, so they darken. */}
        <Word
          segments={segments}
          marks={marks}
          tint={tint}
          card={card}
          kind={kind}
          readable={size !== undefined && size <= SMALL_PILL}
        />
      </span>
    </Tag>
  );
}

/**
 * The word on a big card (card by card, the mistake bank, teacher grading). It shrinks to stay inside the card;
 * a whole verse or sentence is drawn smaller and wraps between its words instead.
 */
export function BigWord({ segments, card, kind }: { segments: Run[]; card?: NurCard | string | null; kind?: string }) {
  const text = segments
    .map((s) => s.text)
    .join("")
    .trim();
  // A word cut into cells (its letters spelled out) has gaps between the cells but is still one word on one line.
  const long = /\s/.test(text) && !segments.some((s) => s.cellBreakAfter);
  // A whole paragraph (the reading passages of the spelling drills) is set as a block of text, not one big line.
  const para = text.length > 90;
  return (
    <span
      className={`nb-bigcard-word nb-fit${long ? " nb-bigcard-long" : ""}${para ? " nb-bigcard-para" : ""}`}
      data-fit-min="0.3"
      data-fit-tall=""
      dir="rtl"
    >
      <Word segments={segments} card={card} kind={kind} />
    </span>
  );
}
