"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { cssVar } from "@/modules/theme/css";

/** Ink colours, as theme tokens (read from the page's CSS variables when drawing). */
const INKS = ["color.purple.deep", "color.red", "color.blue", "color.green.deep"] as const;
/** Line widths, as a share of the page's width, so a drawing keeps its look at any screen size. */
const WIDTH = 0.006;
const ERASER = 0.04;

/** One stroke: points as shares of the page's width and height, so it lands on the same words after a resize. */
type Stroke = { ink: string; erase?: boolean; pts: number[] };

const storeKey = (page: string) => `nur-albayan.pen.v1:${page}`;

function load(page: string): Stroke[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(storeKey(page)) ?? "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function store(page: string, strokes: Stroke[]) {
  try {
    if (strokes.length) window.localStorage.setItem(storeKey(page), JSON.stringify(strokes));
    else window.localStorage.removeItem(storeKey(page));
  } catch {
    // Private mode or full storage: the drawing stays for this visit.
  }
}

const cssColour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(cssVar(token)).trim();

function paint(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number) {
  if (s.pts.length < 2) return;
  ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
  // The eraser only needs an opaque colour: "destination-out" clears whatever it covers.
  ctx.strokeStyle = cssColour(s.ink);
  ctx.lineWidth = (s.erase ? ERASER : WIDTH) * w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(s.pts[0] * w, s.pts[1] * h);
  if (s.pts.length === 2) ctx.lineTo(s.pts[0] * w + 0.1, s.pts[1] * h);
  for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i] * w, s.pts[i + 1] * h);
  ctx.stroke();
}

/**
 * A pen for writing on a book page: a teacher circles a letter or underlines a word, by finger, stylus or
 * mouse. The drawing is kept on this device for each page (and in a signed-in teacher's account) and can be undone or cleared. While the pen is
 * off, the page works as usual and the drawing stays on top of it. Key it by page.
 */
export function PenArea({ page, children }: { page: string; children: React.ReactNode }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [ink, setInk] = useState<string>(INKS[0]);
  const [erase, setErase] = useState(false);
  // Read once (the parent keys this by page); the server has no drawing, and the tools that show it only render with the pen on.
  const [strokes, setStrokes] = useState<Stroke[]>(() => (typeof window === "undefined" ? [] : load(page)));
  const drawing = useRef<Stroke | null>(null);
  // A signed-in teacher's drawing is kept in their account too, so it follows them from the device they prepare
  // on to the one in class. The account's drawing wins; a drawing made here before signing in goes up once.
  const kept = useRef(false);
  const sendTimer = useRef<number | undefined>(undefined);
  const send = (next: Stroke[]) => {
    window.clearTimeout(sendTimer.current);
    sendTimer.current = window.setTimeout(() => {
      void fetch(`/api/v1/me/pen/${page}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ strokes: next }),
        keepalive: true,
      }).catch(() => {});
    }, 800);
  };
  const sendNow = useEffectEvent(send);
  useEffect(() => {
    let live = true;
    void fetch(`/api/v1/me/pen/${page}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ kept: boolean; strokes: Stroke[] | null }>) : null))
      .then((d) => {
        if (!live || !d?.kept) return;
        kept.current = true;
        if (d.strokes) {
          setStrokes(d.strokes);
          store(page, d.strokes);
        } else {
          const here = load(page);
          if (here.length) sendNow(here);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [page]);

  const redraw = useCallback(() => {
    const c = canvas.current;
    const b = box.current;
    if (!c || !b) return;
    const dpr = window.devicePixelRatio || 1;
    const w = b.clientWidth;
    const h = b.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of strokes) paint(ctx, s, w, h);
    if (drawing.current) paint(ctx, drawing.current, w, h);
  }, [strokes]);

  useEffect(() => {
    redraw();
    const b = box.current;
    if (!b) return;
    const ro = new ResizeObserver(redraw);
    ro.observe(b);
    return () => ro.disconnect();
  }, [redraw]);

  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOn(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [on]);

  const save = (next: Stroke[]) => {
    setStrokes(next);
    store(page, next);
    if (kept.current) send(next);
  };
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!on || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = { ink, erase: erase || undefined, pts: at(e) };
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.stopPropagation();
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const r = box.current!.getBoundingClientRect();
    for (const p of events) drawing.current.pts.push((p.clientX - r.left) / r.width, (p.clientY - r.top) / r.height);
    redraw();
  };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.stopPropagation();
    const s = drawing.current;
    drawing.current = null;
    save([...strokes, { ...s, pts: s.pts.map((x) => Math.round(x * 10000) / 10000) }]);
  };

  return (
    <div className="nb-pen">
      <div className="nb-pen-bar nb-no-print" role="toolbar" aria-label={t("pen.tools")}>
        <button
          type="button"
          className="nb-btn nb-btn-quiet nb-pen-toggle"
          aria-pressed={on}
          onClick={() => setOn(!on)}
        >
          <Icon name="pen" size={22} /> {t(on ? "pen.done" : "pen.write")}
        </button>
        {on && (
          <>
            <span className="nb-pen-inks" role="radiogroup" aria-label={t("pen.colour")}>
              {INKS.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={!erase && ink === k}
                  aria-label={t("pen.colourN", { n: i + 1 })}
                  className="nb-pen-ink"
                  style={{ "--c": tokenVar(k) } as React.CSSProperties}
                  onClick={() => {
                    setInk(k);
                    setErase(false);
                  }}
                />
              ))}
            </span>
            <button
              type="button"
              className="nb-pen-tool"
              aria-pressed={erase}
              aria-label={t("pen.eraser")}
              title={t("pen.eraser")}
              onClick={() => setErase(!erase)}
            >
              <Icon name="eraser" size={24} />
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-quiet"
              disabled={!strokes.length}
              onClick={() => save(strokes.slice(0, -1))}
            >
              {t("pen.undo")}
            </button>
            <button type="button" className="nb-btn nb-btn-quiet" disabled={!strokes.length} onClick={() => save([])}>
              {t("pen.clear")}
            </button>
          </>
        )}
      </div>
      <div ref={box} className="nb-pen-area" data-pen={on ? "on" : undefined}>
        {children}
        <canvas
          ref={canvas}
          className="nb-pen-canvas"
          aria-hidden="true"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      </div>
    </div>
  );
}
