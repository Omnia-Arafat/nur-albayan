"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";
import { addCues, cueText, removeCues } from "@/components/book/colour-cues";
import type { NurCard, NurPage } from "@/modules/content/service";

/**
 * Book cards drawn by nur-bayan, the drawing package of nur-albayan-dataset (public/nur-bayan, copied by
 * `pnpm book:import-dataset`): its own code shapes every word with HarfBuzz in the book's fonts and paints each
 * letter and mark in its colour, inside a shadow root the site's CSS cannot reach. Until the package is ready, or
 * if it fails to load, the site's own rendering shows instead.
 */
type NurBayan = {
  setup(options: { base: string }): void;
  ready(): Promise<void>;
  page(n: number, into?: Element): Promise<HTMLElement>;
  load(n: number): Promise<{ sections: { kind: string; cards: NurCard[] }[] }>;
  cardText(card: NurCard, style: unknown, kind: string): HTMLElement;
  spokenText(card: NurCard): HTMLElement;
};
type Nur = { api: NurBayan; style: unknown; css: string };

const BASE = "/nur-bayan/";

/**
 * The site's design for the package's cards, added after its stylesheet in each shadow root. The dataset leaves
 * the card's frame to each site. A card split into cells (the letters of a word, pp. 8-20; the syllables, pp. 18 and
 * 32) shows each cell as a box of its own, as the old site did: the package's divider sat on the kashida that shows
 * a letter's joining form and hid it. The rule table keeps its stacked cells. On a phone the package puts two cards
 * in a line and sets a printed row in one size, so a card of three words (the drills of p. 24) shrank the whole row
 * to a small type; such a card takes the line to itself there. On the big challenge card the cells join into one
 * box (no gap, no border or padding between them, set by --nb-cell-* from outside), so each letter's kashida runs
 * on into the next cell as in the word instead of stopping at a border. A card drawn in place of its skeleton
 * (.nb-word-pop on the host, see settle) pops its words in, as "reveal" in seed/motion.json does for a whole page; the
 * keyframes live here because the words are inside the shadow root, and book.css swaps them for a plain fade
 * (--nb-word-pop) when motion is reduced.
 */
const SITE_CSS = `
:not(.nb-rule_table) > .nb-text > .nb-cell{padding:0 .22em;margin:.06em var(--nb-cell-gap,.1em);border:2px solid var(--line,currentColor);border-radius:.28em;background:var(--fill,transparent)}
:not(.nb-rule_table) > .nb-text > .nb-cell + .nb-cell{border-inline-start-width:var(--nb-cell-join,2px);padding-inline-start:var(--nb-cell-join-pad,.22em);border-start-start-radius:var(--nb-cell-join-r,.28em);border-end-start-radius:var(--nb-cell-join-r,.28em)}
:not(.nb-rule_table) > .nb-text > .nb-cell:has(+ .nb-cell){border-inline-end-width:var(--nb-cell-join,2px);padding-inline-end:var(--nb-cell-join-pad,.22em);border-start-end-radius:var(--nb-cell-join-r,.28em);border-end-end-radius:var(--nb-cell-join-r,.28em)}
.nb-card:not(.nb-rule_table):has(.nb-cell + .nb-cell){background:transparent;border-color:transparent;box-shadow:none}
@media (max-width:640px){.nb-grid > li.nb-oneline:has(.nb-qw ~ .nb-qw ~ .nb-qw){flex-basis:100%}}
:host(.nb-word-pop) .nb-qw{animation:var(--nb-word-pop,nb-word-pop) var(--nb-motion-normal,.3s) var(--nb-easing-standard,ease) backwards}
:host(.nb-word-pop) .nb-qw:nth-of-type(2){animation-delay:60ms}
:host(.nb-word-pop) .nb-qw:nth-of-type(n+3){animation-delay:120ms}
@keyframes nb-word-pop{0%{transform:translateY(.08em) scale(.7);opacity:0}60%{transform:translateY(-.02em) scale(1.07);opacity:1}100%{transform:none;opacity:1}}
@keyframes nb-word-fade{from{opacity:0}}
`;
let loading: Promise<Nur | null> | null = null;

/**
 * A letter cut out of its word (the cells of pp. 8-20) shows its joining form by a kashida, which the package
 * draws back from the card's `forms`, one per side. In the book that stroke is long enough to see; one tatweel of
 * the font is a nub. The package adds one tatweel per form entry, so a cell card gets each entry twice. Display
 * only: the dataset's text and forms are not changed on disk, and cards that are not cut into cells keep one.
 */
const longKashida = new WeakSet<object>();
function lengthenKashida(card: NurCard): NurCard {
  const cells = card.cells as unknown[] | undefined;
  const forms = card.forms as unknown[] | undefined;
  if (!cells || cells.length < 2 || !forms?.length || longKashida.has(card)) return card;
  card.forms = [...forms, ...forms];
  longKashida.add(card);
  return card;
}
/** The package keeps each loaded page and draws page() from it, so lengthening its cards here reaches page(). */
async function loadPage(nur: Nur, n: number) {
  const page = await nur.api.load(n);
  for (const sec of page.sections) sec.cards.forEach(lengthenKashida);
  return page;
}

/** Loads nur-bayan.js, its fonts and its stylesheet once for the whole app. */
export function loadNur(): Promise<Nur | null> {
  loading ??= (async () => {
    try {
      await new Promise<void>((resolve, reject) => {
        const el = document.createElement("script");
        el.src = BASE + "nur-bayan.js";
        el.onload = () => resolve();
        el.onerror = () => reject(new Error("nur-bayan.js did not load"));
        document.head.appendChild(el);
      });
      const api = (window as unknown as { NurBayan: NurBayan }).NurBayan;
      api.setup({ base: BASE });
      await api.ready();
      // The package keeps these to itself; a card drawn inside a pill needs them too (see NurText).
      const [style, css] = await Promise.all([
        fetch(BASE + "style.json").then((r) => r.json()),
        fetch(BASE + "nur-bayan.css").then((r) => r.text()),
      ]);
      return { api, style, css };
    } catch (err) {
      console.error("Book card drawing unavailable:", err);
      loading = null;
      return null;
    }
  })();
  return loading;
}

/**
 * The words of one card, inside the site's own pill or big card. Built as nur-bayan's word() builds a word, but
 * from the whole card (its cells, joining forms, number) and its section kind, which picks the font as in the
 * viewer. `children` is the site's rendering, shown until the drawing is ready; the shadow root (with no slot)
 * then replaces it, and screen readers read the card's text from inside it.
 */
/** How long the skeleton waits for the package before the site's own drawing shows instead. */
const SLOW_MS = 4000;

/**
 * Ends a card's or page's skeleton: "drawn" when the package's drawing took its place (it pops in, the first time
 * only), "fallback" when the site's own drawing shows instead.
 */
function settle(el: HTMLElement, state: "drawn" | "fallback") {
  if (el.dataset.nur !== "wait") return;
  el.dataset.nur = state;
  el.classList.remove("nb-anim-shimmer");
  if (state === "drawn") el.classList.add("nb-word-pop");
}

/** The colour cues setting (see colour-cues.ts). */
const useCuesOn = () => useSetting<boolean>("display.colourCues", false) === true;

/** The words a screen reader hears for a card's colours. */
const cueWords = (t: ReturnType<typeof useT>, card: NurCard) =>
  cueText(card, (colour, text) => t("cue.say", { colour: t(`cue.${colour}`), text }), t("a11y.sep"));

/** Adds the hidden words for a card's colours after its spoken text. */
function sayCues(into: Element, text: string) {
  if (!text || into.querySelector(":scope > .nb-cue-say")) return;
  const say = document.createElement("span");
  say.className = "sr-only nb-cue-say";
  say.textContent = text;
  into.append(say);
}

export function NurText({
  card,
  kind,
  readable = false,
  children,
}: {
  /** The card itself, or its id (p043-r01-i1) to look up in the package's pages, as the mistake bank keeps it. */
  card: NurCard | string;
  kind?: string;
  /** Darken colours too light to read at a small size (see readableColours). */
  readable?: boolean;
  children?: React.ReactNode;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const t = useT();
  const cuesOn = useCuesOn();
  const describe = useEffectEvent((card: NurCard) => cueWords(t, card));
  // A card built by the site (see runsCard) is a new object each render: redraw only when its content changes.
  const key = typeof card === "string" ? card : JSON.stringify(card);
  useEffect(() => {
    let live = true;
    const card: NurCard | string = typeof key === "string" && key.startsWith("{") ? JSON.parse(key) : key;
    const slow = setTimeout(() => host.current && settle(host.current, "fallback"), SLOW_MS);
    loadNur().then(async (nur) => {
      const found = nur && (await cardOf(nur, card, kind));
      const el = host.current;
      if (!el || !live) return;
      clearTimeout(slow);
      // Not drawn by the package after all: the site's own drawing shows.
      if (!nur || !found) return settle(el, "fallback");
      const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
      const sheet = document.createElement("style");
      sheet.textContent = nur.css + SITE_CSS;
      const box = document.createElement("span");
      box.className = "nb-viewer";
      box.append(
        nur.api.spokenText(found.card),
        nur.api.cardText(found.card, withSiteColours(nur, found.card, el, readable), found.kind),
      );
      root.replaceChildren(sheet, box);
      settle(el, "drawn");
      if (cuesOn) {
        addCues(box);
        sayCues(box, describe(found.card));
      }
    });
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, [key, kind, cuesOn, readable]);
  return (
    // While data-nur="wait" the site's drawing is hidden (its space kept) under a shimmering skeleton, so a word is
    // not first shown in the browser's font and then redrawn; settle() ends it. The classes are then changed here,
    // not by React, which leaves an unchanged className alone.
    <span ref={host} className="nur-bayan nb-anim-shimmer" dir="rtl" lang="ar" data-nur="wait">
      {children}
    </span>
  );
}

/**
 * A card built by the site names its colours by the theme's variables (--nb-role-target...). The package paints
 * an SVG fill, which cannot read a CSS variable, so each one is resolved here to the colour it holds now.
 */
function withSiteColours(nur: Nur, card: NurCard, el: Element, readable = false) {
  const names = ((card.colours as [number, string, string][] | undefined) ?? [])
    .map((c) => c[2])
    .filter((c) => c.startsWith("--"));
  const css = getComputedStyle(el);
  const base = nur.style as { colours?: Record<string, string> };
  const colours = { ...base.colours };
  // The package's plain ink is the day theme's; the letters take the theme's ink here, so they stay legible at
  // night (a worksheet, kept in day colours, resolves it to the day ink).
  const ink = css.getPropertyValue("--nb-color-ink").trim();
  if (ink) colours.ink = ink;
  for (const name of names) colours[name] = css.getPropertyValue(name).trim() || "currentColor";
  if (readable)
    for (const [name, value] of Object.entries(colours))
      if (name !== "ink") colours[name] = readableColour(value, colours.ink ?? "");
  return { ...base, colours };
}

/** The contrast with white below which a book colour is too pale for a small word (red and magenta stay as they are). */
const PALE = 3.5;
/** The contrast a pale colour is darkened to. */
const READABLE = 4.5;

const rgbOf = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const luminance = ([r, g, b]: number[]) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const onWhite = (rgb: number[]) => 1.05 / (luminance(rgb) + 0.05);

/**
 * A book colour as a small word in a list shows it: the pale ones (cyan, orange, green, teal, olive) are mixed
 * with the ink, step by step, until they read on white at 4.5:1. The hue stays, so the teaching colour is still
 * recognisable. Colours that are not plain hex values are left as they are.
 */
function readableColour(value: string, ink: string) {
  const rgb = rgbOf(value);
  const dark = rgbOf(ink) ?? [0, 0, 0];
  if (!rgb || onWhite(rgb) >= PALE) return value;
  let mixed = rgb;
  for (let k = 0.1; k <= 1 && onWhite(mixed) < READABLE; k += 0.05)
    mixed = rgb.map((c, i) => Math.round(c * (1 - k) + dark[i] * k));
  return `#${mixed.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

async function cardOf(nur: Nur, card: NurCard | string, kind = "word_rows") {
  if (typeof card !== "string") return { card: lengthenKashida({ ...card }), kind };
  try {
    const page = await loadPage(nur, parseInt(card.slice(1, 4), 10));
    for (const sec of page.sections) {
      const found = sec.cards.find((c) => c.id === card);
      if (found) return { card: found, kind: sec.kind };
    }
  } catch {
    // An id the package does not have: the site's own rendering stays.
  }
  return null;
}

/** A whole printed page as the dataset viewer lays it out (nur-bayan's page()): title, sections, rows, note. */
export function NurPageView({ page, children }: { page: NurPage; children?: React.ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  // The page number now drawn; the site's rendering shows while another page is on its way.
  const [drawn, setDrawn] = useState<number | null>(null);
  // The page whose drawing failed or is slow: the site's own page shows instead of the skeleton.
  const [lateFor, setLateFor] = useState<number | null>(null);
  const t = useT();
  const cuesOn = useCuesOn();
  const describe = useEffectEvent((card: NurCard) => cueWords(t, card));
  // Cues on the drawn page, again whenever the package redraws it (it does when the page's width changes).
  useEffect(() => {
    const root = slot.current?.querySelector(".nur-bayan")?.shadowRoot;
    if (drawn !== page.page || !root) return;
    let cards: Map<string, NurCard> | null = null;
    const apply = async () => {
      if (!cuesOn) return removeCues(root);
      addCues(root);
      if (!cards) {
        const nur = await loadNur();
        if (!nur) return;
        const data = await loadPage(nur, page.page);
        cards = new Map(data.sections.flatMap((sec) => sec.cards.map((c) => [c.id, c] as const)));
      }
      root.querySelectorAll<HTMLElement>("li.nb-card[data-id]").forEach((li) => {
        const card = cards?.get(li.dataset.id ?? "");
        if (card) sayCues(li, describe(card));
      });
    };
    void apply();
    if (!cuesOn) return;
    const watch = new MutationObserver(() => void apply());
    watch.observe(root, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [drawn, page.page, cuesOn]);
  useEffect(() => {
    let live = true;
    slot.current?.replaceChildren();
    const slow = setTimeout(() => setLateFor(page.page), SLOW_MS);
    loadNur().then(async (nur) => {
      const el = slot.current;
      if (!live) return;
      if (!nur) return setLateFor(page.page);
      if (!el) return;
      await loadPage(nur, page.page);
      const drawing = await nur.api.page(page.page);
      if (!live) return;
      clearTimeout(slow);
      const site = document.createElement("style");
      site.textContent = SITE_CSS;
      drawing.shadowRoot?.append(site);
      el.replaceChildren(drawing);
      // The drawn page pops in, again for each new page.
      el.classList.remove("nb-anim-reveal");
      void el.offsetWidth;
      el.classList.add("nb-anim-reveal");
      setDrawn(page.page);
    });
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, [page.page]);
  return (
    <div className="nb-page-host" dir="rtl" lang="ar">
      <div ref={slot} />
      {/* Hidden under a skeleton (its space kept) until the drawing replaces it, as in NurText. */}
      {drawn !== page.page && (
        <div
          className={`nb-nur-wait${lateFor === page.page ? "" : " nb-anim-shimmer"}`}
          data-nur={lateFor === page.page ? "fallback" : "wait"}
        >
          {children}
        </div>
      )}
    </div>
  );
}
