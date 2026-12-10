"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { TEACH_TOOLS, type TeachTool, type TeachToolsView } from "@/modules/teach/tools";
import { cssVar } from "@/modules/theme/css";

/** Ink colours, as theme tokens. */
const INKS = ["color.red", "color.blue", "color.green.deep", "color.purple.deep", "color.yellow", "color.ink"] as const;
/** Line widths in CSS pixels: thin and thick; the highlighter is wider and see-through. */
const WIDTHS = [4, 9] as const;
const HIGHLIGHT = 22;
const LASER_MS = 900;

type Tool = TeachTool | "pointer";
type Line = { t: "pen" | "highlighter"; ink: string; w: number; pts: number[] };
type Box = {
  t: "arrow" | "square" | "ellipse";
  ink: string;
  w: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
type Text = { t: "text"; ink: string; size: number; x: number; y: number; s: string };
type Shape = Line | Box | Text;

const ICON: Record<Tool, string> = {
  pointer: "pointer",
  pen: "pen",
  highlighter: "highlighter",
  arrow: "arrow",
  square: "square",
  ellipse: "ellipse",
  text: "text",
  laser: "laser",
  eraser: "eraser",
};

const colour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(cssVar(token)).trim();

function paint(ctx: CanvasRenderingContext2D, s: Shape) {
  ctx.globalAlpha = s.t === "highlighter" ? 0.35 : 1;
  ctx.strokeStyle = ctx.fillStyle = colour(s.ink);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.t === "text") {
    ctx.font = `700 ${s.size}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textBaseline = "top";
    s.s.split("\n").forEach((line, i) => ctx.fillText(line, s.x, s.y + i * s.size * 1.3));
    return;
  }
  ctx.lineWidth = s.w;
  ctx.beginPath();
  if (s.t === "pen" || s.t === "highlighter") {
    ctx.moveTo(s.pts[0], s.pts[1]);
    if (s.pts.length === 2) ctx.lineTo(s.pts[0] + 0.1, s.pts[1]);
    for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i], s.pts[i + 1]);
    ctx.stroke();
    return;
  }
  const { x1, y1, x2, y2 } = s as Box;
  if (s.t === "square") ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  else if (s.t === "ellipse")
    ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
  else {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(14, s.w * 3.5);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.moveTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  }
  ctx.stroke();
}

/** True when the point (page coordinates) is on the shape, for the eraser. */
function hits(s: Shape, x: number, y: number, ctx: CanvasRenderingContext2D) {
  const r = 14;
  if (s.t === "pen" || s.t === "highlighter") {
    for (let i = 0; i < s.pts.length; i += 2) if (Math.hypot(s.pts[i] - x, s.pts[i + 1] - y) < r + s.w / 2) return true;
    return false;
  }
  if (s.t === "text") {
    ctx.font = `700 ${s.size}px ${getComputedStyle(document.body).fontFamily}`;
    const lines = s.s.split("\n");
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    return x > s.x - r && x < s.x + w + r && y > s.y - r && y < s.y + lines.length * s.size * 1.3 + r;
  }
  const { x1, y1, x2, y2 } = s as Box;
  const [l, rr, t, b] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
  if (s.t === "arrow") {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x1 + k * dx - x, y1 + k * dy - y) < r;
  }
  return x > l - r && x < rr + r && y > t - r && y < b + r;
}

/**
 * Teaching tools in a side bar, like a video call's annotation: a teacher or an admin writes, highlights,
 * points and marks over any screen of the site while teaching. Drawings sit on the page (they scroll with it)
 * and go when the page changes. The admin can switch the bar off or leave tools out for the whole site, and
 * each teacher can do the same for themself (teacher home, "Teaching tools").
 */
export function TeachTools() {
  const t = useT();
  const path = usePathname();
  const [view, setView] = useState<TeachToolsView | null>(null);
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<Tool>("pointer");
  const [ink, setInk] = useState<string>(INKS[0]);
  const [width, setWidth] = useState<number>(WIDTHS[0]);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [past, setPast] = useState<Shape[][]>([]);
  const [typing, setTyping] = useState<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Shape | null>(null);
  const laser = useRef<{ x: number; y: number; at: number }[]>([]);
  const frame = useRef(0);
  // The laser's fade asks for the next frame through a ref (a callback cannot name itself while it is made).
  const again = useRef<() => void>(() => {});

  useEffect(() => {
    const load = () =>
      fetch("/api/v1/me/teach-tools", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<TeachToolsView>) : null))
        .then(setView)
        .catch(() => setView(null));
    load();
    window.addEventListener("nb-teach-tools", load);
    return () => window.removeEventListener("nb-teach-tools", load);
  }, []);

  // A new screen starts clean, like a new share.
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setShapes([]);
    setPast([]);
    setTyping(null);
  }

  const tools = TEACH_TOOLS.filter((x) => !view?.hidden.includes(x));
  const active = tool !== "pointer" && !tools.includes(tool as TeachTool) ? "pointer" : tool;

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(-window.scrollX, -window.scrollY);
    for (const s of shapes) paint(ctx, s);
    if (live.current) paint(ctx, live.current);
    // The laser: a short trail that fades.
    const now = performance.now();
    laser.current = laser.current.filter((p) => now - p.at < LASER_MS);
    const red = colour("color.red");
    for (let i = 0; i < laser.current.length; i++) {
      const p = laser.current[i];
      const life = 1 - (now - p.at) / LASER_MS;
      ctx.globalAlpha = life;
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.arc(p.x, p.y, i === laser.current.length - 1 ? 9 : 6 * life + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (laser.current.length) frame.current = requestAnimationFrame(() => again.current());
  }, [shapes]);
  useEffect(() => {
    again.current = redraw;
  }, [redraw]);

  useEffect(() => {
    redraw();
    const on = () => redraw();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(frame.current);
    };
  }, [redraw]);

  const commit = (next: Shape[]) => {
    setPast((p) => [...p.slice(-49), shapes]);
    setShapes(next);
  };

  // Esc puts the pen down (back to the pointer), so the page can be used again.
  useEffect(() => {
    if (active === "pointer") return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || typing) return;
      e.stopPropagation();
      setTool("pointer");
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [active, typing]);

  if (!view?.enabled || !tools.length) return null;

  const at = (e: React.PointerEvent) => ({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button > 0) return;
    const { x, y } = at(e);
    if (active === "text") {
      // Keep the click from taking the keyboard away from the box it opens.
      e.preventDefault();
      if (!typing) setTyping({ x: e.clientX, y: e.clientY });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (active === "laser") laser.current.push({ x, y, at: e.timeStamp });
    else if (active === "eraser") erase(x, y);
    else if (active === "pen" || active === "highlighter")
      live.current = { t: active, ink, w: active === "highlighter" ? HIGHLIGHT : width, pts: [x, y] };
    else if (active !== "pointer") live.current = { t: active, ink, w: width, x1: x, y1: y, x2: x, y2: y };
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = at(e);
    if (active === "laser") {
      laser.current.push({ x, y, at: e.timeStamp });
      cancelAnimationFrame(frame.current);
      redraw();
      return;
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (active === "eraser") return erase(x, y);
    const s = live.current;
    if (!s) return;
    if (s.t === "pen" || s.t === "highlighter") s.pts.push(x, y);
    else if (s.t !== "text") Object.assign(s, { x2: x, y2: y });
    redraw();
  };
  const up = () => {
    const s = live.current;
    live.current = null;
    if (s) commit([...shapes, s]);
  };
  const erase = (x: number, y: number) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const left = shapes.filter((s) => !hits(s, x, y, ctx));
    if (left.length !== shapes.length) commit(left);
  };
  const place = (text: string) => {
    if (typing && text.trim())
      commit([
        ...shapes,
        {
          t: "text",
          ink,
          size: width === WIDTHS[0] ? 24 : 36,
          x: typing.x + window.scrollX,
          y: typing.y + window.scrollY,
          s: text,
        },
      ]);
    setTyping(null);
  };
  const undo = () => {
    if (!past.length) return;
    setShapes(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const clear = () => shapes.length && commit([]);

  return (
    <>
      <canvas
        ref={canvas}
        className="nb-teach-canvas"
        data-tool={active}
        aria-hidden="true"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {typing && (
        <textarea
          className="nb-teach-type"
          // A new box for each click, so it opens empty and takes the keyboard.
          key={`${typing.x}:${typing.y}`}
          autoFocus
          rows={1}
          aria-label={t("teach.typeHere")}
          placeholder={t("teach.typeHere")}
          style={{ left: typing.x, top: typing.y, color: tokenVar(ink), fontSize: width === WIDTHS[0] ? 24 : 36 }}
          onBlur={(e) => place(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              place(e.currentTarget.value);
            } else if (e.key === "Escape") setTyping(null);
          }}
        />
      )}
      <aside className="nb-teach" data-open={open ? "" : undefined} aria-label={t("teach.title")}>
        <button
          type="button"
          className="nb-teach-toggle nb-tr-press"
          aria-expanded={open}
          title={open ? t("teach.hide") : t("teach.title")}
          aria-label={open ? t("teach.hide") : t("teach.title")}
          onClick={() => {
            setOpen(!open);
            if (open) setTool("pointer");
          }}
        >
          <Icon name={open ? "next" : "tools"} size={26} className={open ? "nb-dir-flip" : undefined} />
        </button>
        {open && (
          <div className="nb-teach-bar" role="toolbar" aria-orientation="vertical" aria-label={t("teach.title")}>
            {(["pointer", ...tools] as Tool[]).map((x) => (
              <button
                key={x}
                type="button"
                className="nb-teach-btn"
                aria-pressed={active === x}
                title={t(`teach.tool.${x}`)}
                aria-label={t(`teach.tool.${x}`)}
                onClick={() => setTool(x)}
              >
                <Icon name={ICON[x]} size={24} />
              </button>
            ))}
            <span className="nb-teach-sep" aria-hidden="true" />
            <div className="nb-teach-inks" role="radiogroup" aria-label={t("teach.colour")}>
              {INKS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={ink === c}
                  aria-label={t(`teach.ink.${c}`)}
                  title={t(`teach.ink.${c}`)}
                  className="nb-teach-ink"
                  style={{ background: tokenVar(c) }}
                  onClick={() => setInk(c)}
                />
              ))}
            </div>
            <button
              type="button"
              className="nb-teach-btn nb-teach-width"
              aria-pressed={width === WIDTHS[1]}
              title={t("teach.thick")}
              aria-label={t("teach.thick")}
              onClick={() => setWidth(width === WIDTHS[0] ? WIDTHS[1] : WIDTHS[0])}
            >
              <span style={{ height: width, background: tokenVar(ink) }} />
            </button>
            <span className="nb-teach-sep" aria-hidden="true" />
            <button
              type="button"
              className="nb-teach-btn"
              title={t("teach.undo")}
              aria-label={t("teach.undo")}
              disabled={!past.length}
              onClick={undo}
            >
              <Icon name="undo" size={24} />
            </button>
            <button
              type="button"
              className="nb-teach-btn"
              title={t("teach.clear")}
              aria-label={t("teach.clear")}
              disabled={!shapes.length}
              onClick={clear}
            >
              <Icon name="trash" size={24} />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
