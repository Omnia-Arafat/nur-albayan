"use client";

import { track } from "@/components/app/usage";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { freehand } from "@/components/book/freehand";
import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { TEACH_TOOLS, type TeachTool, type TeachToolsView } from "@/modules/teach/tools";
import { cssVar } from "@/modules/theme/css";
import { opening } from "@/components/app/opening";

/** Ink colours, as theme tokens. */
const INKS = ["color.red", "color.blue", "color.green.deep", "color.purple.deep", "color.yellow", "color.ink"] as const;
/** Line widths in CSS pixels: thin and thick; the highlighter is wider and see-through. */
const WIDTHS = [4, 9] as const;
const HIGHLIGHT = 22;
const LASER_MS = 900;
/** Room left around a lit or marked word, in CSS pixels. */
const PAD = 6;
/** How near an edge of a cover (CSS pixels) a grab takes that edge rather than the one facing the drag. */
const EDGE = 28;
/** A cover dragged thinner than this is gone: it has been pulled open. */
const OPEN = 10;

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
/** A curtain: an opaque cover over part of the page, pulled open edge by edge. Kept with l < r and t < b. */
type Cover = { t: "cover"; l: number; top: number; r: number; b: number };
/** A word coloured in, like a highlighter pen over it (page coordinates). */
type Mark = { t: "mark"; ink: string; l: number; top: number; r: number; b: number };
/** An area of the page, in page coordinates. */
type Area = { l: number; top: number; r: number; b: number };
type Shape = Line | Box | Text | Cover | Mark;
type Edge = "l" | "top" | "r" | "b";
type Shape3 = Box["t"];
const SHAPES: Shape3[] = ["arrow", "square", "ellipse"];
const isShape = (x: Tool): x is Shape3 => (SHAPES as Tool[]).includes(x);
/** The tools that draw in a colour: the colours and the line width show only while one of them is in hand. */
const INKED: Tool[] = ["pen", "highlighter", "arrow", "square", "ellipse", "text", "mark"];

const ICON: Record<Tool, string> = {
  pointer: "pointer",
  pen: "pen",
  highlighter: "highlighter",
  arrow: "arrow",
  square: "square",
  ellipse: "ellipse",
  text: "text",
  laser: "laser",
  curtain: "curtain",
  spotlight: "spotlight",
  mark: "mark-word",
  eraser: "eraser",
};

const colour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(cssVar(token)).trim();

function paint(ctx: CanvasRenderingContext2D, s: Shape, done = true) {
  if (s.t === "mark") {
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = colour(s.ink);
    ctx.beginPath();
    ctx.roundRect(s.l, s.top, s.r - s.l, s.b - s.top, 8);
    ctx.fill();
    return;
  }
  if (s.t === "cover") {
    const w = s.r - s.l;
    const h = s.b - s.top;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour("color.pill.lavender.fill");
    ctx.fillRect(s.l, s.top, w, h);
    ctx.strokeStyle = colour("color.pill.lavender.line");
    ctx.lineWidth = 3;
    ctx.strokeRect(s.l, s.top, w, h);
    // Folds, like a stage curtain, and grips on the edges to pull it open.
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = s.l + 26; x < s.r - 10; x += 26) {
      ctx.moveTo(x, s.top + 6);
      ctx.lineTo(x, s.b - 6);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colour("color.purple.deep");
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    const mx = (s.l + s.r) / 2;
    const my = (s.top + s.b) / 2;
    ctx.beginPath();
    if (w > 60) {
      ctx.moveTo(mx - 18, s.top + 6);
      ctx.lineTo(mx + 18, s.top + 6);
      ctx.moveTo(mx - 18, s.b - 6);
      ctx.lineTo(mx + 18, s.b - 6);
    }
    if (h > 60) {
      ctx.moveTo(s.l + 6, my - 18);
      ctx.lineTo(s.l + 6, my + 18);
      ctx.moveTo(s.r - 6, my - 18);
      ctx.lineTo(s.r - 6, my + 18);
    }
    ctx.stroke();
    return;
  }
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
  if (s.t === "pen" || s.t === "highlighter") {
    ctx.fill(freehand(s.pts, s.w, { even: s.t === "highlighter", done }));
    return;
  }
  ctx.lineWidth = s.w;
  ctx.beginPath();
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
  if (s.t === "cover" || s.t === "mark") return x >= s.l && x <= s.r && y >= s.top && y <= s.b;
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

/** The topmost cover under a point, if any. */
const coverAt = (shapes: Shape[], x: number, y: number) => {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (s.t === "cover" && x >= s.l && x <= s.r && y >= s.top && y <= s.b) return i;
  }
  return -1;
};

/** The edge of a cover a grab at (x, y) takes: the nearest one, when the grab is close to it. */
function edgeAt(c: Cover, x: number, y: number): Edge | null {
  const d: [Edge, number][] = [
    ["l", x - c.l],
    ["r", c.r - x],
    ["top", y - c.top],
    ["b", c.b - y],
  ];
  const [edge, dist] = d.sort((a, b) => a[1] - b[1])[0];
  return dist <= EDGE ? edge : null;
}

/** True when the element's text is one word: no space inside, and short. */
const oneWord = (el: Element) => {
  const text = el.textContent?.trim() ?? "";
  return text.length > 0 && text.length <= 30 && !/\s/.test(text);
};

/**
 * The word under a point of the screen (screen coordinates), as an area of the page with a little room around it,
 * or null when there is no word there. The book page is drawn inside a shadow root, so the search goes into it.
 * The drawing canvas lies over the page: it lets the point through while the search runs.
 */
function wordAt(x: number, y: number, canvas: HTMLCanvasElement | null): Area | null {
  const before = canvas?.style.pointerEvents ?? "";
  if (canvas) canvas.style.pointerEvents = "none";
  try {
    let el = document.elementFromPoint(x, y);
    const roots: ShadowRoot[] = [];
    while (el?.shadowRoot) {
      roots.push(el.shadowRoot);
      const inner = el.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === el) break;
      el = inner;
    }
    if (!el) return null;
    const doc = document as Document & {
      caretPositionFromPoint?: (
        x: number,
        y: number,
        o?: { shadowRoots?: ShadowRoot[] },
      ) => { offsetNode: Node; offset: number } | null;
    };
    let node: Node | null = null;
    let at = 0;
    const pos = doc.caretPositionFromPoint?.(x, y, { shadowRoots: roots });
    if (pos) [node, at] = [pos.offsetNode, pos.offset];
    else {
      const r = document.caretRangeFromPoint?.(x, y);
      if (r) [node, at] = [r.startContainer, r.startOffset];
    }
    let rect: DOMRect | null = null;
    if (node instanceof Text) {
      const s = node.data;
      if (/\s/.test(s.trim())) {
        // A run of words in one piece of text: the word is the letters around the point.
        let a = Math.min(at, s.length);
        let b = a;
        while (a > 0 && !/\s/.test(s[a - 1])) a--;
        while (b < s.length && !/\s/.test(s[b])) b++;
        if (b > a) {
          const range = document.createRange();
          range.setStart(node, a);
          range.setEnd(node, b);
          rect = range.getBoundingClientRect();
        }
      } else if (node.parentElement) {
        // A word drawn in pieces (a letter or a mark each): the largest element that still holds one word.
        let w: Element = node.parentElement;
        while (w.parentElement && oneWord(w.parentElement)) w = w.parentElement;
        rect = w.getBoundingClientRect();
      }
    }
    const near = (r: DOMRect) => x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8;
    if (!rect || !rect.width || !near(rect)) {
      // No text found at the point: the element there, when it is small enough to be a word.
      const r = el.getBoundingClientRect();
      rect = oneWord(el) && r.width < window.innerWidth * 0.6 ? r : null;
    }
    if (!rect || !rect.width) return null;
    return {
      l: rect.left + window.scrollX - PAD,
      top: rect.top + window.scrollY - PAD,
      r: rect.right + window.scrollX + PAD,
      b: rect.bottom + window.scrollY + PAD,
    };
  } finally {
    if (canvas) canvas.style.pointerEvents = before;
  }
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
  /** The shape the shapes button takes up again: the last one used. */
  const [lastShape, setLastShape] = useState<Shape3>("arrow");
  const [width, setWidth] = useState<number>(WIDTHS[0]);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [past, setPast] = useState<Shape[][]>([]);
  const [typing, setTyping] = useState<{ x: number; y: number } | null>(null);
  const [board, setBoard] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Shape | null>(null);
  const laser = useRef<{ x: number; y: number; at: number }[]>([]);
  /** What the light shows (a word, or an area dragged round), in page coordinates; the rest of the screen is dimmed. */
  const [lit, setLit] = useState<Area | null>(null);
  /** An area being dragged round for the light: where the drag began (page and screen coordinates) and where it is. */
  const litDrag = useRef<{ x: number; y: number; cx: number; cy: number; x2: number; y2: number } | null>(null);
  /** A cover being pulled open: which one, and the edge in hand (or the edge the drag's direction picks). */
  const pull = useRef<{ i: number; edge: Edge | null; x: number; y: number; from: Cover } | null>(null);
  const frame = useRef(0);
  // The laser's fade asks for the next frame through a ref (a callback cannot name itself while it is made).
  const again = useRef<() => void>(() => {});

  useEffect(() => {
    const load = () =>
      fetch("/api/v1/me/teach-tools", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<TeachToolsView>) : null))
        .then(setView)
        .catch(() => setView(null));
    // First with the page's opening request; after a change (the teacher's own choice), on its own.
    void opening<TeachToolsView>("teachTools", "/api/v1/me/teach-tools").then(setView);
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
    setLit(null);
  }

  const tools = TEACH_TOOLS.filter((x) => !view?.hidden.includes(x));
  const active = tool !== "pointer" && !tools.includes(tool as TeachTool) ? "pointer" : tool;
  const spotOn = active === "spotlight";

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
    if (live.current) paint(ctx, live.current, false);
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
    // The light: the screen is dimmed but for the word or the area chosen (and the area being dragged round).
    const d = litDrag.current;
    const hole: Area | null = d
      ? { l: Math.min(d.x, d.x2), top: Math.min(d.y, d.y2), r: Math.max(d.x, d.x2), b: Math.max(d.y, d.y2) }
      : lit;
    if (spotOn && hole) {
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = colour("color.ink");
      ctx.beginPath();
      ctx.rect(window.scrollX, window.scrollY, w, h);
      ctx.roundRect(hole.l, hole.top, hole.r - hole.l, hole.b - hole.top, 12);
      ctx.fill("evenodd");
      ctx.globalAlpha = 1;
    }
    if (laser.current.length) frame.current = requestAnimationFrame(() => again.current());
  }, [shapes, spotOn, lit]);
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

  // Board mode: the site's bars step aside and the page or the card fills the screen (full screen where the
  // browser allows it). Leaving full screen (Esc) leaves board mode too.
  const boardOn = board && Boolean(view?.enabled && view.board);
  useEffect(() => {
    const root = document.documentElement;
    if (!boardOn) return;
    root.dataset.board = "";
    if (!document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
    const left = () => !document.fullscreenElement && setBoard(false);
    document.addEventListener("fullscreenchange", left);
    return () => {
      delete root.dataset.board;
      document.removeEventListener("fullscreenchange", left);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [boardOn]);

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
    if (active === "mark") {
      // A tap colours the word in; a tap on a coloured word takes the colour off.
      const on = shapes.findIndex((s) => s.t === "mark" && x >= s.l && x <= s.r && y >= s.top && y <= s.b);
      if (on >= 0) return commit(shapes.filter((_, i) => i !== on));
      const word = wordAt(e.clientX, e.clientY, canvas.current);
      if (word) commit([...shapes, { t: "mark", ink, ...word }]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (active === "spotlight") {
      litDrag.current = { x, y, cx: e.clientX, cy: e.clientY, x2: x, y2: y };
      return;
    }
    if (active === "curtain") {
      const i = coverAt(shapes, x, y);
      if (i >= 0) {
        const c = shapes[i] as Cover;
        pull.current = { i, edge: edgeAt(c, x, y), x, y, from: c };
        return;
      }
      live.current = { t: "cover", l: x, top: y, r: x, b: y };
      pull.current = null;
      return redraw();
    }
    if (active === "laser") laser.current.push({ x, y, at: e.timeStamp });
    else if (active === "eraser") erase(x, y);
    else if (active === "pen" || active === "highlighter")
      live.current = { t: active, ink, w: active === "highlighter" ? HIGHLIGHT : width, pts: [x, y] };
    else if (active !== "pointer") live.current = { t: active, ink, w: width, x1: x, y1: y, x2: x, y2: y };
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = at(e);
    if (active === "spotlight") {
      const d = litDrag.current;
      if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      Object.assign(d, { x2: x, y2: y });
      return redraw();
    }
    if (active === "laser") {
      laser.current.push({ x, y, at: e.timeStamp });
      cancelAnimationFrame(frame.current);
      redraw();
      return;
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (active === "eraser") return erase(x, y);
    const g = pull.current;
    if (g) {
      const dx = x - g.x;
      const dy = y - g.y;
      // A grab in the middle takes the edge the drag starts towards: down opens the top, and so on.
      if (!g.edge) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        g.edge = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? "top" : "b") : dx > 0 ? "l" : "r";
      }
      const c = { ...g.from };
      if (g.edge === "top") c.top = Math.min(g.from.b, g.from.top + dy);
      else if (g.edge === "b") c.b = Math.max(g.from.top, g.from.b + dy);
      else if (g.edge === "l") c.l = Math.min(g.from.r, g.from.l + dx);
      else c.r = Math.max(g.from.l, g.from.r + dx);
      // Pulled outward, the edge grows the cover back.
      if (c.l > c.r) [c.l, c.r] = [c.r, c.l];
      if (c.top > c.b) [c.top, c.b] = [c.b, c.top];
      setShapes((all) => all.map((s, i) => (i === g.i ? c : s)));
      return;
    }
    const s = live.current;
    if (!s) return;
    if (s.t === "pen" || s.t === "highlighter") s.pts.push(x, y);
    else if (s.t === "cover") Object.assign(s, { r: x, b: y });
    else if (s.t !== "text") Object.assign(s, { x2: x, y2: y });
    redraw();
  };
  const up = () => {
    const d = litDrag.current;
    if (d) {
      // A drag lights the area dragged round (a line, an example); a tap lights the word tapped, or nothing.
      litDrag.current = null;
      const moved = Math.max(Math.abs(d.x2 - d.x), Math.abs(d.y2 - d.y)) > OPEN;
      setLit(
        moved
          ? { l: Math.min(d.x, d.x2), top: Math.min(d.y, d.y2), r: Math.max(d.x, d.x2), b: Math.max(d.y, d.y2) }
          : wordAt(d.cx, d.cy, canvas.current),
      );
      return redraw();
    }
    const g = pull.current;
    pull.current = null;
    if (g) {
      // One undo step for the whole pull; a cover pulled all but shut is gone.
      const c = shapes[g.i] as Cover;
      const before = shapes.map((s, i) => (i === g.i ? g.from : s));
      setPast((p) => [...p.slice(-49), before]);
      if (c.r - c.l < OPEN || c.b - c.top < OPEN) setShapes(shapes.filter((_, i) => i !== g.i));
      return;
    }
    let s = live.current;
    live.current = null;
    if (s?.t === "cover") {
      const { l, top, r, b } = s;
      s = { t: "cover", l: Math.min(l, r), top: Math.min(top, b), r: Math.max(l, r), b: Math.max(top, b) };
      if (s.r - s.l < OPEN * 2 || s.b - s.top < OPEN * 2) return redraw();
    }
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
  const pick = (x: Tool) => {
    setTool(x);
    if (x !== "pointer") track(`teach.${x}`);
    if (isShape(x)) setLastShape(x);
  };
  const tool3 = (x: Tool) => (
    <button
      key={x}
      type="button"
      className="nb-teach-btn"
      aria-pressed={active === x}
      title={t.has(`teach.hint.${x}`) ? t(`teach.hint.${x}`) : t(`teach.tool.${x}`)}
      aria-label={t(`teach.tool.${x}`)}
      onClick={() => pick(x)}
    >
      <Icon name={ICON[x]} size={24} />
    </button>
  );
  // The bar's order, with the shapes the site and the teacher keep folded into one place (where the first was).
  const shapes3 = tools.filter(isShape);
  const bar: (Tool | "shapes")[] = (["pointer", ...tools] as Tool[]).flatMap((x) =>
    !isShape(x) ? [x] : x === shapes3[0] ? (["shapes"] as const) : [],
  );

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
          <Icon name={open ? "forward" : "tools"} size={26} />
        </button>
        {open && (
          <div className="nb-teach-bar" role="toolbar" aria-orientation="vertical" aria-label={t("teach.title")}>
            {/* The tools scroll if the screen is short; undo and clear stay in reach at the foot. */}
            <div className="nb-teach-list">
              {bar.map((x) =>
                x === "shapes" ? (
                  // The three shapes are one button (the last shape used); while a shape is in hand all three show.
                  isShape(active) ? (
                    <div key={x} className="nb-teach-group" role="group" aria-label={t("teach.shapes")}>
                      {shapes3.map((y) => tool3(y))}
                    </div>
                  ) : (
                    tool3(shapes3.includes(lastShape) ? lastShape : shapes3[0])
                  )
                ) : (
                  tool3(x)
                ),
              )}
              {view.board && (
                <button
                  type="button"
                  className="nb-teach-btn"
                  aria-pressed={boardOn}
                  title={boardOn ? t("teach.boardExit") : t("teach.board")}
                  aria-label={boardOn ? t("teach.boardExit") : t("teach.board")}
                  onClick={() => setBoard(!boardOn)}
                >
                  <Icon name="board" size={24} />
                </button>
              )}
              {INKED.includes(active) && (
                <>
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
                </>
              )}
            </div>
            <div className="nb-teach-foot">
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
          </div>
        )}
      </aside>
    </>
  );
}
