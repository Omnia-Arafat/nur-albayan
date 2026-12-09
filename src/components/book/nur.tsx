"use client";

import { useEffect, useRef, useState } from "react";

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
let loading: Promise<Nur | null> | null = null;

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
export function NurText({
  card,
  kind,
  children,
}: {
  /** The card itself, or its id (p043-r01-i1) to look up in the package's pages, as the mistake bank keeps it. */
  card: NurCard | string;
  kind?: string;
  children?: React.ReactNode;
}) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let live = true;
    loadNur().then(async (nur) => {
      if (!nur) return;
      const found = await cardOf(nur, card, kind);
      const el = host.current;
      if (!found || !el || !live) return;
      const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
      const sheet = document.createElement("style");
      sheet.textContent = nur.css;
      const box = document.createElement("span");
      box.className = "nb-viewer";
      box.append(nur.api.spokenText(found.card), nur.api.cardText(found.card, nur.style, found.kind));
      root.replaceChildren(sheet, box);
    });
    return () => {
      live = false;
    };
  }, [card, kind]);
  return (
    <span ref={host} className="nur-bayan" dir="rtl" lang="ar">
      {children}
    </span>
  );
}

async function cardOf(nur: Nur, card: NurCard | string, kind = "word_rows") {
  if (typeof card !== "string") return { card, kind };
  try {
    const page = await nur.api.load(parseInt(card.slice(1, 4), 10));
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
  useEffect(() => {
    let live = true;
    slot.current?.replaceChildren();
    loadNur().then(async (nur) => {
      const el = slot.current;
      if (!nur || !el || !live) return;
      const drawing = await nur.api.page(page.page);
      if (!live) return;
      el.replaceChildren(drawing);
      setDrawn(page.page);
    });
    return () => {
      live = false;
    };
  }, [page.page]);
  return (
    <div className="nb-page-host" dir="rtl" lang="ar">
      <div ref={slot} />
      {drawn !== page.page && children}
    </div>
  );
}
