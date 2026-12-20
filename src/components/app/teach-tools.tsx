"use client";

import { markStart } from "@/components/app/tour";
import { ToolsTour } from "@/components/app/tours";
import { track } from "@/components/app/usage";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { freehand, freshCanvas } from "@/components/book/freehand";
import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { TrafficLight } from "./traffic-light";
import { usePresent } from "./present";
import { TEACH_TOOLS, type TeachTool, type TeachToolsView } from "@/modules/teach/tools";
import { cssVar } from "@/modules/theme/css";
import { opening } from "@/components/app/opening";

/** Ink colours, as theme tokens. */
const INKS = ["color.red", "color.blue", "color.green.deep", "color.purple.deep", "color.yellow", "color.ink"] as const;
/** Line widths in CSS pixels: thin and thick; the highlighter is wider and see-through. */
const WIDTHS = [4, 9] as const;
/** The highlighter's thin and thick widths. */
const HIGHLIGHTS = [16, 28] as const;
const LASER_MS = 900;
/** Room left around a lit or marked word, in CSS pixels. */
const PAD = 6;
/** How near an edge of a cover (CSS pixels) a grab takes that edge rather than the one facing the drag. */
const EDGE = 28;
/** A cover dragged thinner than this is gone: it has been pulled open. */
const OPEN = 10;

type Tool = TeachTool | "pointer" | "select";
/**
 * Where a shape is pinned: the printed book page when it was drawn on it, else the screen's main content. A shape
 * is kept in its anchor's units (UNITS across the anchor's width, from its top-left corner), so zooming, resizing
 * the window or scrolling keeps it on the same words.
 */
type Anchor = "book" | "main";
const UNITS = 1000;
const ANCHOR: Record<Anchor, string> = { book: ".nb-book", main: "main" };
/** An anchor on the screen now: its top-left corner (screen pixels) and screen pixels per unit. */
type Frame = { x: number; y: number; k: number };
function frameOf(a: Anchor): Frame | null {
  const r = document.querySelector(ANCHOR[a])?.getBoundingClientRect();
  if (r && r.width >= 1) return { x: r.left, y: r.top, k: r.width / UNITS };
  // A screen with no main content: the document itself, one unit to a pixel.
  return a === "main" ? { x: -window.scrollX, y: -window.scrollY, k: 1 } : null;
}
/** The anchor under a point of the screen: the book page when the point is on it. */
function anchorAt(cx: number, cy: number): Anchor {
  const r = document.querySelector(ANCHOR.book)?.getBoundingClientRect();
  return r && r.width && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom ? "book" : "main";
}
const toUnits = (f: Frame, cx: number, cy: number) => ({ x: (cx - f.x) / f.k, y: (cy - f.y) / f.k });

/**
 * A shape drawn on the book page is also pinned to the smallest element round it (a word, a line, a card), by its
 * child-index path from the page. The page reflows rather than scales when the window changes, so the element, not
 * the page, keeps the drawing on its words. `o` is that element's top-right corner (the book reads right to left) and
 * height in the page's units when the shape was pinned; the shape's points are kept from that corner.
 */
type Pinned = { a?: Anchor; el?: number[]; o?: [number, number, number] };

/** The book page's element at a child-index path, if it is still there. */
function elementAt(path: number[]): Element | null {
  let el: Element | ShadowRoot | null = document.querySelector(ANCHOR.book);
  for (const i of path)
    el = i === INTO_SHADOW ? ((el as Element | null)?.shadowRoot ?? null) : (el?.children[i] ?? null);
  return el instanceof Element ? el : null;
}
/** A step of a pinned path that goes into an element's shadow root (a page the book package draws whole). */
const INTO_SHADOW = -1;
/** The element holding this one: its parent, or the host of the shadow root it sits in. */
const holder = (el: Element): Element | null =>
  el.parentElement ?? (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
/** Where a shape's units sit on the screen now: its element's frame, else its anchor's. */
function frameFor(s: Pinned): Frame | null {
  if (!s.el || !s.o) return frameOf(s.a ?? "main");
  const r = elementAt(s.el)?.getBoundingClientRect();
  if (r && r.height >= 1) return { x: r.right, y: r.top, k: r.height / s.o[2] };
  // The element is gone (the page changed): the place it had on the page.
  const f = frameOf("book");
  return f && { x: f.x + s.o[0] * f.k, y: f.y + s.o[1] * f.k, k: f.k };
}
/** A freehand line; `pr` is a stylus's pressure at each point (a mouse or a finger has none). */
type Line = Pinned & { t: "pen" | "highlighter"; ink: string; w: number; pts: number[]; pr?: number[] };
type Box = Pinned & {
  t: "arrow" | "square" | "ellipse";
  ink: string;
  w: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
/** Written text: `x` is where its lines start, their right end in Arabic (`dir` "rtl") and their left end otherwise. */
type Text = Pinned & { t: "text"; ink: string; size: number; x: number; y: number; s: string; dir?: "rtl" | "ltr" };
/** A curtain: an opaque cover over part of the page, pulled open edge by edge. Kept with l < r and t < b. */
type Cover = Pinned & { t: "cover"; l: number; top: number; r: number; b: number };
/** A word coloured in, like a highlighter pen over it (page coordinates). */
type Mark = Pinned & { t: "mark"; ink: string; l: number; top: number; r: number; b: number };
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
  select: "select",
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

/** One key for each tool (none of the site's own reading keys: g, 1, 2, ?, Enter, space, Backspace). */
const KEYS: Partial<Record<Tool, string>> = {
  select: "v",
  pen: "p",
  highlighter: "h",
  arrow: "a",
  square: "r",
  ellipse: "o",
  text: "t",
  laser: "l",
  curtain: "c",
  spotlight: "s",
  mark: "m",
  eraser: "e",
};
const TOOL_OF = Object.fromEntries(Object.entries(KEYS).map(([tool, k]) => [k, tool as Tool]));

/** Each page's drawings, kept in this browser so they are there again when the teacher comes back. */
const SAVED = (path: string) => `nur-albayan.teach.${path}`;
function loadShapes(path: string): Shape[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(SAVED(path)) ?? "[]");
    // Only entries that look like shapes: a damaged or older entry is dropped rather than breaking the drawing.
    const kinds = ["pen", "highlighter", "arrow", "square", "ellipse", "text", "cover", "mark"];
    return Array.isArray(v)
      ? (v.filter((x) => x && typeof x === "object" && kinds.includes((x as { t?: unknown }).t as string)) as Shape[])
      : [];
  } catch {
    return [];
  }
}
function saveShapes(path: string, shapes: Shape[]) {
  try {
    if (shapes.length)
      window.localStorage.setItem(
        SAVED(path),
        // Two decimals is far finer than a pixel and keeps long pen strokes small in the store.
        JSON.stringify(shapes, (_, x) => (typeof x === "number" ? Math.round(x * 100) / 100 : x)),
      );
    else window.localStorage.removeItem(SAVED(path));
  } catch {
    // Private mode or a full store: the drawings stay for this visit only.
  }
}

const colour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(cssVar(token)).trim();
const fontOf = (size: number) => `700 ${size}px ${getComputedStyle(document.body).fontFamily}`;

/** The box a text covers (its anchor's units): it runs left of its point in Arabic, right of it otherwise. */
function textBox(s: Text, ctx: CanvasRenderingContext2D): Area {
  ctx.font = fontOf(s.size);
  const lines = s.s.split("\n");
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const l = s.dir === "rtl" ? s.x - w : s.x;
  return { l, top: s.y, r: l + w, b: s.y + lines.length * s.size * 1.3 };
}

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
    ctx.font = fontOf(s.size);
    ctx.textBaseline = "top";
    // Set outright: the canvas would otherwise take the page's direction, while the box round it is reckoned here.
    ctx.direction = s.dir ?? "ltr";
    ctx.textAlign = s.dir === "rtl" ? "right" : "left";
    s.s.split("\n").forEach((line, i) => ctx.fillText(line, s.x, s.y + i * s.size * 1.3));
    return;
  }
  if (s.t === "pen" || s.t === "highlighter") {
    ctx.fill(freehand(s.pts, s.w, { even: s.t === "highlighter", done, pressure: s.pr }));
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

/** True when the point (page coordinates) is on the shape, for the eraser and choosing. A hollow square or ellipse
 * is only its outline, so a drawing inside it can still be reached. */
function hits(s: Shape, x: number, y: number, ctx: CanvasRenderingContext2D, r = 14) {
  if (s.t === "cover" || s.t === "mark") return x >= s.l && x <= s.r && y >= s.top && y <= s.b;
  if (s.t === "pen" || s.t === "highlighter") {
    for (let i = 0; i < s.pts.length; i += 2) if (Math.hypot(s.pts[i] - x, s.pts[i + 1] - y) < r + s.w / 2) return true;
    return false;
  }
  if (s.t === "text") {
    const b = textBox(s, ctx);
    return x > b.l - r && x < b.r + r && y > b.top - r && y < b.b + r;
  }
  const { x1, y1, x2, y2 } = s as Box;
  const [l, rr, t, b] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
  if (s.t === "arrow") {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x1 + k * dx - x, y1 + k * dy - y) < r;
  }
  const near = x > l - r && x < rr + r && y > t - r && y < b + r;
  if (s.t === "square") return near && !(x > l + r && x < rr - r && y > t + r && y < b - r);
  const rx = (rr - l) / 2;
  const ry = (b - t) / 2;
  // A very flat ellipse is all outline.
  if (rx < r || ry < r) return near;
  return Math.abs(Math.hypot((x - l - rx) / rx, (y - t - ry) / ry) - 1) * Math.min(rx, ry) < r;
}

/** The box round a shape, in its anchor's units. */
function boundsOf(s: Shape, ctx: CanvasRenderingContext2D): Area {
  if (s.t === "cover" || s.t === "mark") return { l: s.l, top: s.top, r: s.r, b: s.b };
  if (s.t === "pen" || s.t === "highlighter") {
    const xs = s.pts.filter((_, i) => i % 2 === 0);
    const ys = s.pts.filter((_, i) => i % 2 === 1);
    const h = s.w / 2;
    return { l: Math.min(...xs) - h, top: Math.min(...ys) - h, r: Math.max(...xs) + h, b: Math.max(...ys) + h };
  }
  if (s.t === "text") return textBox(s, ctx);
  const { x1, y1, x2, y2 } = s as Box;
  return { l: Math.min(x1, x2), top: Math.min(y1, y2), r: Math.max(x1, x2), b: Math.max(y1, y2) };
}

/** A new shape on the book page pinned to the smallest element round it (see `Pinned`). */
function pin(s: Shape, ctx: CanvasRenderingContext2D): Shape {
  const root = document.querySelector(ANCHOR.book);
  const f = frameOf("book");
  if (s.a !== "book" || s.el || !root || !f) return s;
  const b = boundsOf(s, ctx);
  const box = { l: f.x + b.l * f.k, top: f.y + b.top * f.k, r: f.x + b.r * f.k, b: f.y + b.b * f.k };
  const cx = (box.l + box.r) / 2;
  const cy = (box.top + box.b) / 2;
  let under = document.elementsFromPoint(cx, cy).find((e) => e !== root && root.contains(e)) ?? null;
  // Down into the book package's drawing, where a whole page can sit in one shadow root.
  // (A shadow root's elementsFromPoint also lists what lies over it, such as this canvas: keep only its own.)
  while (under?.shadowRoot) {
    const inside = under.shadowRoot;
    const inner = inside.elementsFromPoint(cx, cy).find((e) => e.getRootNode() === inside);
    if (!inner) break;
    under = inner;
  }
  const room = 12;
  let el: Element | null = under;
  while (el && el !== root) {
    const r = el.getBoundingClientRect();
    if (
      r.height >= 8 &&
      r.left - room <= box.l &&
      r.right + room >= box.r &&
      r.top - room <= box.top &&
      r.bottom + room >= box.b
    )
      break;
    el = holder(el);
  }
  // A box of many cards or lines (a row, a section) changes shape when the page reflows: a drawing round it stays on
  // the page, scaled with its width, rather than on that box.
  if (!el || el === root || el.getBoundingClientRect().height > Math.max(200, (box.b - box.top) * 2)) return s;
  const path: number[] = [];
  for (let n: Element | null = el; n && n !== root; n = holder(n)) {
    const up = n.parentNode as Element | ShadowRoot | null;
    if (!up) return s;
    path.unshift(Array.prototype.indexOf.call(up.children, n));
    if (up instanceof ShadowRoot) path.unshift(INTO_SHADOW);
  }
  const r = el.getBoundingClientRect();
  const o: [number, number, number] = [(r.right - f.x) / f.k, (r.top - f.y) / f.k, r.height / f.k];
  return { ...mapShape(s, (x, y) => [x - o[0], y - o[1]]), el: path, o };
}

/** A shape with every point moved by `f`; text grows with `grow`. Covers and marks stay with l < r and t < b. */
function mapShape(s: Shape, f: (x: number, y: number) => [number, number], grow = 1): Shape {
  if (s.t === "pen" || s.t === "highlighter") {
    const pts: number[] = [];
    for (let i = 0; i + 1 < s.pts.length; i += 2) pts.push(...f(s.pts[i], s.pts[i + 1]));
    return { ...s, pts };
  }
  if (s.t === "text") {
    const [x, y] = f(s.x, s.y);
    return { ...s, x, y, size: Math.max(6, s.size * grow) };
  }
  if (s.t === "cover" || s.t === "mark") {
    const [l, top] = f(s.l, s.top);
    const [r, b] = f(s.r, s.b);
    return { ...s, l: Math.min(l, r), top: Math.min(top, b), r: Math.max(l, r), b: Math.max(top, b) };
  }
  const box = s as Box;
  const [x1, y1] = f(box.x1, box.y1);
  const [x2, y2] = f(box.x2, box.y2);
  return { ...box, x1, y1, x2, y2 };
}

/** The topmost cover under a point, if any. */
const coverAt = (shapes: Shape[], pointIn: (s: Shape) => { x: number; y: number }) => {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (s.t !== "cover") continue;
    const { x, y } = pointIn(s);
    if (x >= s.l && x <= s.r && y >= s.top && y <= s.b) return i;
  }
  return -1;
};

/** The edge of a cover a grab at (x, y) takes: the nearest one, when the grab is within `room` (the cover's units). */
function edgeAt(c: Cover, x: number, y: number, room: number): Edge | null {
  const d: [Edge, number][] = [
    ["l", x - c.l],
    ["r", c.r - x],
    ["top", y - c.top],
    ["b", c.b - y],
  ];
  const [edge, dist] = d.sort((a, b) => a[1] - b[1])[0];
  return dist <= room ? edge : null;
}

/** True when the element's text is one word: no space inside, and short. */
const oneWord = (el: Element) => {
  const text = el.textContent?.trim() ?? "";
  return text.length > 0 && text.length <= 30 && !/\s/.test(text);
};

/**
 * The word under a point of the screen (screen coordinates), as an area of the screen with a little room round it,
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
    const pad = (r: DOMRect): Area => ({ l: r.left - PAD, top: r.top - PAD, r: r.right + PAD, b: r.bottom + PAD });
    // The book's words are pictures of their letters (svg.nb-qw) in the package's shadow root, with no text to find:
    // a spelling cell is taken whole, else the word the picture belongs to.
    const host = el.matches(".nur-bayan")
      ? el
      : el.querySelectorAll(".nur-bayan").length === 1
        ? el.querySelector(".nur-bayan")
        : null;
    const drawn = el.closest(".nb-cell") ?? el.closest(".nb-text") ?? host?.shadowRoot?.querySelector(".nb-text");
    if (drawn) {
      const r = (drawn.matches(".nb-cell") ? drawn : pieceOf(drawn, el, x)).getBoundingClientRect();
      if (r.width) return pad(r);
    }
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
    return pad(rect);
  } finally {
    if (canvas) canvas.style.pointerEvents = before;
  }
}

/**
 * The word a point on a drawn book text falls in. A text read as one word (a word card, or a word cut into
 * syllables "ثَــ - ــثَ") is taken whole; in a line of several words, the picture of the word under the point
 * (or the nearest one).
 */
function pieceOf(text: Element, el: Element, x: number): Element {
  const spoken = text.parentElement?.querySelector(".sr-only")?.textContent ?? "";
  if (
    spoken
      .replace(/\s*-\s*/g, "")
      .trim()
      .split(/\s+/).length <= 1
  )
    return text;
  const own = el.closest("svg.nb-qw");
  if (own) return own;
  let best: Element = text;
  let gap = Infinity;
  for (const w of text.querySelectorAll("svg.nb-qw")) {
    const r = w.getBoundingClientRect();
    const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    if (d < gap) [best, gap] = [w, d];
  }
  return best;
}

/** Which part of a screen is showing (a lesson's stage or card), from the page's `data-teach-scope`. */
function useTeachScope() {
  const [scope, setScope] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setScope(document.querySelector("[data-teach-scope]")?.getAttribute("data-teach-scope") ?? null);
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-teach-scope"],
    });
    return () => watch.disconnect();
  }, []);
  return scope;
}

/** A box being typed in: where its text starts (screen pixels), its direction, and the text it changes, if any. */
type Typing = {
  id: number;
  x: number;
  y: number;
  dir: "rtl" | "ltr";
  edit?: number;
  value?: string;
  ink?: string;
  size?: number;
};
/** The room between a typing box's edge and its text (border and padding), so the text stays where it was typed. */
const TYPE_IN = { x: 8, y: 4 };

/** The grip at a chosen shape's corner that resizes it, in screen pixels. */
const HANDLE = 14;

/**
 * Teaching tools in a side bar, like a video call's annotation: a teacher or an admin writes, highlights,
 * points and marks over any screen of the site while teaching. Drawings are pinned to the book page or the page's
 * content (they stay on the same words when the page scrolls, zooms or is resized), can be chosen, moved, resized
 * and deleted, and are kept for each page in this browser. The admin can switch the bar off or leave tools out for
 * the whole site, and each teacher can do the same for themself (teacher home, "Teaching tools").
 */
export function TeachTools() {
  const t = useT();
  const pathname = usePathname();
  // Each screen keeps its own drawings, and within a lesson each stage and card its own.
  const scope = useTeachScope();
  const path = scope ? `${pathname}#${scope}` : pathname;
  const [view, setView] = useState<TeachToolsView | null>(null);
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<Tool>("pointer");
  const [ink, setInk] = useState<string>(INKS[0]);
  /** The shape the shapes button takes up again: the last one used. */
  const [lastShape, setLastShape] = useState<Shape3>("arrow");
  const [width, setWidth] = useState<number>(WIDTHS[0]);
  // This page's drawings as last left here (the canvas is drawn only in the browser, so the server's empty list
  // never shows).
  const [shapes, setShapes] = useState<Shape[]>(() => (typeof window === "undefined" ? [] : loadShapes(path)));
  const [past, setPast] = useState<Shape[][]>([]);
  const [future, setFuture] = useState<Shape[][]>([]);
  /** The shape chosen with the select tool, by its place in `shapes`. */
  const [sel, setSel] = useState<number | null>(null);
  const [typing, setTyping] = useState<Typing | null>(null);
  /** The box whose text is still to be placed (a box closed another way places nothing). */
  const openBox = useRef(0);
  const boxCount = useRef(0);
  const typeBox = useRef<HTMLTextAreaElement>(null);
  /** An eraser sweep under way: the drawings before it, so the whole sweep is one undo step. */
  const sweep = useRef<Shape[] | null>(null);
  const [board, setBoard] = useState(false);
  const [present, setPresent] = usePresent();
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Shape | null>(null);
  /** The laser's trail, in the main content's units. */
  const laser = useRef<{ x: number; y: number; at: number }[]>([]);
  /** What the light shows (a word, or an area dragged round), in the main content's units; the rest is dimmed. */
  const [lit, setLit] = useState<Area | null>(null);
  /** An area being dragged round for the light: where the drag began (units and screen) and where it is. */
  const litDrag = useRef<{ x: number; y: number; cx: number; cy: number; x2: number; y2: number } | null>(null);
  /** A cover being pulled open: which one, and the edge in hand (or the edge the drag's direction picks). */
  const pull = useRef<{ i: number; edge: Edge | null; x: number; y: number; from: Cover } | null>(null);
  /** A chosen shape being moved or resized: where the drag began (units) and the shapes before it. */
  const grab = useRef<{
    i: number;
    mode: "move" | "resize";
    x: number;
    y: number;
    from: Shape;
    box: Area;
    before: Shape[];
  } | null>(null);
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

  // Another screen brings back what was drawn on it before; the steps to undo start again.
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setShapes(loadShapes(path));
    setPast([]);
    setFuture([]);
    setSel(null);
    setTyping(null);
    setLit(null);
  }
  // Every change is kept for this page (Clear empties it).
  useEffect(() => saveShapes(shownPath, shapes), [shapes, shownPath]);

  const tools = TEACH_TOOLS.filter((x) => !view?.hidden.includes(x));
  const active = tool !== "pointer" && tool !== "select" && !tools.includes(tool as TeachTool) ? "pointer" : tool;
  const spotOn = active === "spotlight";
  const chosen = active === "select" && sel !== null && shapes[sel] ? sel : null;
  const editing = typing?.edit ?? null;

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    // The canvas's own size on the screen (it fills the window but for a scroll bar), in CSS pixels.
    const box = c.getBoundingClientRect();
    const w = box.width || window.innerWidth;
    const h = box.height || window.innerHeight;
    const ctx = freshCanvas(c, w, h);
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    // Each shape is drawn in its anchor's place and scale as the anchor sits on the screen now.
    const inFrame = (x: Anchor | Pinned) => {
      const f = typeof x === "string" ? frameOf(x) : frameFor(x);
      if (f) ctx.setTransform(dpr * f.k, 0, 0, dpr * f.k, dpr * f.x, dpr * f.y);
      return f;
    };
    // A text being changed shows in its box, not under it.
    shapes.forEach((s, i) => i !== editing && inFrame(s) && paint(ctx, s));
    if (live.current && inFrame(live.current)) paint(ctx, live.current, false);
    // The chosen shape: a dashed box round it and a grip at its corner to resize it.
    const picked = chosen !== null ? shapes[chosen] : null;
    const pf = picked && inFrame(picked);
    if (picked && pf) {
      const b = boundsOf(picked, ctx);
      const m = 6 / pf.k;
      const hs = HANDLE / pf.k;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colour("color.purple.deep");
      ctx.lineWidth = 2 / pf.k;
      ctx.setLineDash([6 / pf.k, 4 / pf.k]);
      ctx.strokeRect(b.l - m, b.top - m, b.r - b.l + 2 * m, b.b - b.top + 2 * m);
      ctx.setLineDash([]);
      ctx.fillStyle = colour("color.surface");
      ctx.fillRect(b.r + m - hs / 2, b.b + m - hs / 2, hs, hs);
      ctx.strokeRect(b.r + m - hs / 2, b.b + m - hs / 2, hs, hs);
    }
    // The laser: a short trail that fades.
    const fm = inFrame("main") as Frame;
    const now = performance.now();
    laser.current = laser.current.filter((p) => now - p.at < LASER_MS);
    const red = colour("color.red");
    for (let i = 0; i < laser.current.length; i++) {
      const p = laser.current[i];
      const life = 1 - (now - p.at) / LASER_MS;
      ctx.globalAlpha = life;
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (i === laser.current.length - 1 ? 9 : 6 * life + 1) / fm.k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The light: the screen is dimmed but for the word or the area chosen (and the area being dragged round).
    const d = litDrag.current;
    const hole: Area | null = d
      ? { l: Math.min(d.x, d.x2), top: Math.min(d.y, d.y2), r: Math.max(d.x, d.x2), b: Math.max(d.y, d.y2) }
      : lit;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (spotOn && hole) {
      ctx.globalAlpha = 0.78;
      // Dim with a dark colour in both themes: at night the ink is light and the paper dark.
      ctx.fillStyle = colour(document.documentElement.dataset.theme === "dark" ? "color.paper" : "color.ink");
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.roundRect(
        fm.x + hole.l * fm.k,
        fm.y + hole.top * fm.k,
        (hole.r - hole.l) * fm.k,
        (hole.b - hole.top) * fm.k,
        12,
      );
      ctx.fill("evenodd");
      ctx.globalAlpha = 1;
    }
    if (laser.current.length) frame.current = requestAnimationFrame(() => again.current());
  }, [shapes, spotOn, lit, chosen, editing]);
  useEffect(() => {
    again.current = redraw;
  }, [redraw]);

  useEffect(() => {
    redraw();
    const on = () => redraw();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    // A phone's browser bars come and go without a window resize.
    window.visualViewport?.addEventListener("resize", on);
    // The page's content can change size without the window doing so (a picture loads, the book page is drawn).
    const sizes = new ResizeObserver(on);
    sizes.observe(document.body);
    document.querySelectorAll(`${ANCHOR.book}, ${ANCHOR.main}`).forEach((el) => sizes.observe(el));
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      window.visualViewport?.removeEventListener("resize", on);
      sizes.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [redraw, shownPath]);

  const commit = (next: Shape[]) => {
    setPast((p) => [...p.slice(-49), shapes]);
    setFuture([]);
    const ctx = canvas.current?.getContext("2d");
    setShapes(ctx ? next.map((s) => pin(s, ctx)) : next);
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
    // Esc leaves board mode also where there is no full screen (an iPhone's browser, or a refused request).
    const esc = (e: KeyboardEvent) =>
      e.key === "Escape" &&
      !document.fullscreenElement &&
      !(e.target as HTMLElement | null)?.closest?.(".nb-tour") &&
      setBoard(false);
    document.addEventListener("fullscreenchange", left);
    document.addEventListener("keydown", esc);
    return () => {
      delete root.dataset.board;
      document.removeEventListener("fullscreenchange", left);
      document.removeEventListener("keydown", esc);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [boardOn]);

  // One pen at a time: a tool in hand or board mode puts the book page's own pen down, and taking that pen up puts
  // these tools down.
  const busyHere = boardOn || active !== "pointer";
  useEffect(() => {
    if (busyHere) window.dispatchEvent(new Event("nb-teach-busy"));
  }, [busyHere]);
  useEffect(() => {
    const off = () => setTool("pointer");
    window.addEventListener("nb-pen-on", off);
    return () => window.removeEventListener("nb-pen-on", off);
  }, []);

  /** The frame of an anchor, or of a shape (its element's when it is pinned to one). */
  const frameAny = (x: Anchor | Pinned) =>
    (typeof x === "string" ? frameOf(x) : frameFor(x)) ?? (frameOf("main") as Frame);
  /** A point of the screen in an anchor's or a shape's units. */
  const unitsIn = (x: Anchor | Pinned, cx: number, cy: number) => toUnits(frameAny(x), cx, cy);
  const scaleOf = (x: Anchor | Pinned) => frameAny(x).k;
  const ctx2d = () => canvas.current?.getContext("2d") ?? null;
  /** True when a point of the screen is on the shape (a little room round it). */
  const hitsAt = (s: Shape, cx: number, cy: number, ctx: CanvasRenderingContext2D) => {
    const f = frameFor(s);
    if (!f) return false;
    const p = toUnits(f, cx, cy);
    return hits(s, p.x, p.y, ctx, 14 / f.k);
  };
  const topAt = (cx: number, cy: number) => {
    const ctx = ctx2d();
    if (!ctx) return -1;
    for (let i = shapes.length - 1; i >= 0; i--) if (hitsAt(shapes[i], cx, cy, ctx)) return i;
    return -1;
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button > 0) return;
    const cx = e.clientX;
    const cy = e.clientY;
    if (active === "text") {
      // Keep the click from taking the keyboard away from the box it opens.
      e.preventDefault();
      const ctx = ctx2d();
      const on = ctx ? shapes.findLastIndex((s) => s.t === "text" && hitsAt(s, cx, cy, ctx)) : -1;
      // A box already open keeps its text; a click away from any text opens the next box there.
      if (typing) {
        place(typing.id, typeBox.current?.value ?? "");
        if (on < 0) openAt(cx, cy);
        return;
      }
      if (on >= 0) {
        // A tap on a text written before opens it again to change it.
        const s = shapes[on] as Text;
        const f = frameFor(s);
        if (!f) return;
        const dir = s.dir ?? "ltr";
        const id = ++boxCount.current;
        openBox.current = id;
        setTyping({
          id,
          x: f.x + s.x * f.k + (dir === "rtl" ? TYPE_IN.x : -TYPE_IN.x),
          y: f.y + s.y * f.k - TYPE_IN.y,
          dir,
          edit: on,
          value: s.s,
          ink: s.ink,
          size: s.size * f.k,
        });
        return;
      }
      openAt(cx, cy);
      return;
    }
    if (active === "mark") {
      // A tap colours the word in; a tap on a coloured word takes the colour off.
      const on = shapes.findIndex((s) => {
        if (s.t !== "mark") return false;
        const f = frameFor(s);
        const p = f && toUnits(f, cx, cy);
        return Boolean(p && p.x >= s.l && p.x <= s.r && p.y >= s.top && p.y <= s.b);
      });
      if (on >= 0) return commit(shapes.filter((_, i) => i !== on));
      const word = wordAt(cx, cy, canvas.current);
      if (!word) return;
      const a = anchorAt(cx, cy);
      const p1 = unitsIn(a, word.l, word.top);
      const p2 = unitsIn(a, word.r, word.b);
      commit([...shapes, { t: "mark", a, ink, l: p1.x, top: p1.y, r: p2.x, b: p2.y }]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (active === "select") {
      const ctx = ctx2d();
      if (!ctx) return;
      // The grip at the chosen shape's corner resizes it; a press on a shape chooses it and starts moving it.
      if (chosen !== null) {
        const s = shapes[chosen];
        const f = frameFor(s);
        if (f) {
          const b = boundsOf(s, ctx);
          const m = 6 / f.k;
          const p = toUnits(f, cx, cy);
          if (Math.hypot(p.x - (b.r + m), p.y - (b.b + m)) <= HANDLE / f.k) {
            grab.current = { i: chosen, mode: "resize", x: p.x, y: p.y, from: s, box: b, before: shapes };
            return;
          }
        }
      }
      const i = topAt(cx, cy);
      setSel(i >= 0 ? i : null);
      if (i < 0) return;
      const p = unitsIn(shapes[i], cx, cy);
      grab.current = {
        i,
        mode: "move",
        x: p.x,
        y: p.y,
        from: shapes[i],
        box: boundsOf(shapes[i], ctx),
        before: shapes,
      };
      return;
    }
    if (active === "spotlight") {
      const p = unitsIn("main", cx, cy);
      litDrag.current = { x: p.x, y: p.y, cx, cy, x2: p.x, y2: p.y };
      return;
    }
    if (active === "curtain") {
      const i = coverAt(shapes, (s) => unitsIn(s, cx, cy));
      if (i >= 0) {
        const c = shapes[i] as Cover;
        const p = unitsIn(c, cx, cy);
        pull.current = { i, edge: edgeAt(c, p.x, p.y, EDGE / scaleOf(c)), x: p.x, y: p.y, from: c };
        return;
      }
      const a = anchorAt(cx, cy);
      const p = unitsIn(a, cx, cy);
      live.current = { t: "cover", a, l: p.x, top: p.y, r: p.x, b: p.y };
      pull.current = null;
      return redraw();
    }
    if (active === "laser") {
      const p = unitsIn("main", cx, cy);
      laser.current.push({ x: p.x, y: p.y, at: e.timeStamp });
    } else if (active === "eraser") {
      sweep.current = shapes;
      erase(cx, cy);
    } else if (active !== "pointer") {
      const a = anchorAt(cx, cy);
      const k = scaleOf(a);
      const p = unitsIn(a, cx, cy);
      if (active === "pen" || active === "highlighter")
        // A stylus gives its real pressure; a mouse or a finger leaves it to the speed of the line.
        live.current = {
          t: active,
          a,
          ink,
          w: (active === "highlighter" ? HIGHLIGHTS[width === WIDTHS[0] ? 0 : 1] : width) / k,
          pts: [p.x, p.y],
          ...(e.pointerType === "pen" ? { pr: [e.pressure || 0.5] } : {}),
        };
      else live.current = { t: active, a, ink, w: width / k, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    }
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cx = e.clientX;
    const cy = e.clientY;
    if (active === "spotlight") {
      const d = litDrag.current;
      if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const p = unitsIn("main", cx, cy);
      Object.assign(d, { x2: p.x, y2: p.y });
      return redraw();
    }
    if (active === "laser") {
      const p = unitsIn("main", cx, cy);
      laser.current.push({ x: p.x, y: p.y, at: e.timeStamp });
      cancelAnimationFrame(frame.current);
      redraw();
      return;
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const gr = grab.current;
    if (gr) {
      const p = unitsIn(gr.from, cx, cy);
      const dx = p.x - gr.x;
      const dy = p.y - gr.y;
      let next: Shape;
      if (gr.mode === "move") next = mapShape(gr.from, (x, y) => [x + dx, y + dy]);
      else if (gr.from.t === "arrow") {
        // An arrow's end nearest the grip follows the pointer and the other stays, so a level or upright arrow can
        // be lengthened and turned too.
        const a = gr.from;
        next =
          a.x2 + a.y2 >= a.x1 + a.y1 ? { ...a, x2: a.x2 + dx, y2: a.y2 + dy } : { ...a, x1: a.x1 + dx, y1: a.y1 + dy };
      } else {
        // Resizing from the corner grip keeps the opposite corner where it is.
        const { l, top, r, b } = gr.box;
        const sx = Math.max(0.05, (r - l + dx) / Math.max(1, r - l));
        const sy = Math.max(0.05, (b - top + dy) / Math.max(1, b - top));
        next = mapShape(gr.from, (x, y) => [l + (x - l) * sx, top + (y - top) * sy], sy);
      }
      setShapes((all) => all.map((s, i) => (i === gr.i ? next : s)));
      return;
    }
    if (active === "eraser") return erase(cx, cy);
    const g = pull.current;
    if (g) {
      const p = unitsIn(g.from, cx, cy);
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      // A grab in the middle takes the edge the drag starts towards: down opens the top, and so on.
      if (!g.edge) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) * scaleOf(g.from) < 6) return;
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
    if (s.t === "pen" || s.t === "highlighter") {
      // Every point the pointer passed through since the last event, so a fast pen stroke stays smooth.
      const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const ev of all.length ? all : [e.nativeEvent]) {
        const q = unitsIn(s, ev.clientX, ev.clientY);
        s.pts.push(q.x, q.y);
        s.pr?.push(ev.pressure || 0.5);
      }
    } else {
      const p = unitsIn(s, cx, cy);
      if (s.t === "cover") Object.assign(s, { r: p.x, b: p.y });
      else if (s.t !== "text" && s.t !== "mark") Object.assign(s, { x2: p.x, y2: p.y });
    }
    redraw();
  };
  const up = () => {
    const swept = sweep.current;
    sweep.current = null;
    if (swept) {
      // One undo step for the whole sweep of the eraser.
      if (swept !== shapes) {
        setPast((p) => [...p.slice(-49), swept]);
        setFuture([]);
      }
      return;
    }
    const d = litDrag.current;
    if (d) {
      // A drag lights the area dragged round (a line, an example); a tap lights the word tapped, or nothing.
      litDrag.current = null;
      const moved = Math.max(Math.abs(d.x2 - d.x), Math.abs(d.y2 - d.y)) * scaleOf("main") > OPEN;
      const word = moved ? null : wordAt(d.cx, d.cy, canvas.current);
      const w1 = word && unitsIn("main", word.l, word.top);
      const w2 = word && unitsIn("main", word.r, word.b);
      setLit(
        moved
          ? { l: Math.min(d.x, d.x2), top: Math.min(d.y, d.y2), r: Math.max(d.x, d.x2), b: Math.max(d.y, d.y2) }
          : w1 && w2
            ? { l: w1.x, top: w1.y, r: w2.x, b: w2.y }
            : null,
      );
      return redraw();
    }
    const gr = grab.current;
    grab.current = null;
    if (gr) {
      // One undo step for the whole move or resize.
      if (shapes[gr.i] !== gr.from) {
        setPast((p) => [...p.slice(-49), gr.before]);
        setFuture([]);
      }
      return;
    }
    const g = pull.current;
    pull.current = null;
    if (g) {
      // One undo step for the whole pull; a cover pulled all but shut is gone.
      const c = shapes[g.i] as Cover;
      const before = shapes.map((s, i) => (i === g.i ? g.from : s));
      setPast((p) => [...p.slice(-49), before]);
      setFuture([]);
      const k = scaleOf(c);
      if ((c.r - c.l) * k < OPEN || (c.b - c.top) * k < OPEN) setShapes(shapes.filter((_, i) => i !== g.i));
      return;
    }
    let s = live.current;
    live.current = null;
    if (s?.t === "cover") {
      const { l, top, r, b } = s;
      s = { t: "cover", a: s.a, l: Math.min(l, r), top: Math.min(top, b), r: Math.max(l, r), b: Math.max(top, b) };
      const k = scaleOf(s);
      if ((s.r - s.l) * k < OPEN * 2 || (s.b - s.top) * k < OPEN * 2) return redraw();
    }
    // A click that did not draw a shape out leaves none behind.
    if (s && (s.t === "arrow" || s.t === "square" || s.t === "ellipse")) {
      const k = scaleOf(s);
      if (Math.max(Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1)) * k < 6) return redraw();
    }
    if (s) commit([...shapes, s]);
  };
  const erase = (cx: number, cy: number) => {
    const ctx = ctx2d();
    if (!ctx) return;
    const left = shapes.filter((s) => !hitsAt(s, cx, cy, ctx));
    if (left.length !== shapes.length) {
      setSel(null);
      // During a sweep the undo step is taken once, when it ends.
      if (sweep.current) setShapes(left);
      else commit(left);
    }
  };
  /** Opens a typing box at a point, kept inside the window, its text running the page's way. */
  const openAt = (cx: number, cy: number) => {
    const dir = document.documentElement.dir === "rtl" ? "rtl" : "ltr";
    const wide = document.documentElement.clientWidth;
    // Room for the box (its width before any typing), so it opens whole inside the window.
    const room = Math.min(wide - 16, 300);
    const x = dir === "rtl" ? Math.min(wide - 8, Math.max(room, cx)) : Math.max(8, Math.min(wide - room, cx));
    const id = ++boxCount.current;
    openBox.current = id;
    setTyping({ id, x, y: Math.max(8, Math.min(window.innerHeight - 60, cy)), dir });
  };
  /** Places a typing box's text (or changes the text it was opened on), once. */
  const place = (id: number, text: string) => {
    const box = typing;
    if (!box || id !== openBox.current || box.id !== id) return;
    openBox.current = 0;
    setTyping(null);
    if (box.edit !== undefined) {
      const old = shapes[box.edit];
      if (old?.t !== "text" || text === old.s) return;
      if (!text.trim()) return commit(shapes.filter((_, i) => i !== box.edit));
      return commit(shapes.map((s, i) => (i === box.edit ? { ...old, s: text } : s)));
    }
    if (!text.trim()) return;
    const tx = box.x + (box.dir === "rtl" ? -TYPE_IN.x : TYPE_IN.x);
    const ty = box.y + TYPE_IN.y;
    const a = anchorAt(tx, ty);
    const p = unitsIn(a, tx, ty);
    commit([
      ...shapes,
      {
        t: "text",
        a,
        dir: box.dir,
        ink,
        size: (width === WIDTHS[0] ? 24 : 36) / scaleOf(a),
        x: p.x,
        y: p.y,
        s: text,
      },
    ]);
  };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [...f, shapes]);
    setShapes(past[past.length - 1]);
    setPast(past.slice(0, -1));
    setSel(null);
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, shapes]);
    setShapes(future[future.length - 1]);
    setFuture(future.slice(0, -1));
    setSel(null);
  };
  const clear = () => {
    if (!shapes.length) return;
    setSel(null);
    commit([]);
  };
  const removeChosen = () => {
    if (chosen === null) return;
    setSel(null);
    commit(shapes.filter((_, i) => i !== chosen));
  };
  /** Moves the chosen shape by screen pixels (the arrow keys). */
  const nudge = (dx: number, dy: number) => {
    if (chosen === null) return;
    const k = scaleOf(shapes[chosen]);
    commit(shapes.map((s, i) => (i === chosen ? mapShape(s, (x, y) => [x + dx / k, y + dy / k]) : s)));
  };
  const usable = (x: Tool) => x === "pointer" || x === "select" || tools.includes(x as TeachTool);
  const pick = (x: Tool) => {
    setTool(x);
    if (x !== "select") setSel(null);
    if (x !== "pointer") track(`teach.${x}`);
    if (isShape(x)) setLastShape(x);
  };

  // While the bar is open: Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes, one letter takes each tool, Esc lets
  // go of the chosen shape and then puts the pen down, and Delete or the arrows act on the chosen shape. None of
  // them while typing in a box.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (typing) return;
    const el = e.target as HTMLElement | null;
    // Nor in a tour's card, whose keys (Esc, Enter) are its own.
    if (el?.isContentEditable || el?.closest?.("input, textarea, select, .nb-tour, .nb-tour-resume")) return;
    const mod = e.ctrlKey || e.metaKey;
    // A letter by its own name on a Latin keyboard (QWERTY, AZERTY...), and by its place on any other (Arabic).
    const k = /^[a-z]$/i.test(e.key)
      ? e.key.toLowerCase()
      : /^Key[A-Z]$/.test(e.code)
        ? e.code.slice(3).toLowerCase()
        : e.key.toLowerCase();
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    let done = true;
    if (mod && !e.altKey && k === "z") (e.shiftKey ? redo : undo)();
    else if (mod && !e.altKey && k === "y") redo();
    else if (mod || e.altKey) done = false;
    else if (e.key === "Escape") {
      if (chosen !== null) setSel(null);
      else if (active !== "pointer") setTool("pointer");
      else done = false;
    } else if (chosen !== null && (e.key === "Delete" || e.key === "Backspace")) removeChosen();
    else if (chosen !== null && arrows[e.key]) {
      const step = e.shiftKey ? 10 : 1;
      nudge(arrows[e.key][0] * step, arrows[e.key][1] * step);
    } else if (TOOL_OF[k] && usable(TOOL_OF[k])) pick(TOOL_OF[k]);
    else done = false;
    if (done) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  });
  const listening = open && Boolean(view?.enabled);
  useEffect(() => {
    if (!listening) return;
    const key = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [listening]);

  if (!view?.enabled || !tools.length) return null;

  /** A tool's name with its key, for the button's tooltip. */
  const keyed = (label: string, key?: string) => (key ? `${label} (${key.toUpperCase()})` : label);
  const tool3 = (x: Tool) => (
    <button
      key={x}
      type="button"
      className="nb-teach-btn"
      data-tour={x === "curtain" ? "teach-curtain" : undefined}
      aria-pressed={active === x}
      title={keyed(
        t.has(`teach.hint.${x}`) ? t(`teach.hint.${x}`) : t(`teach.tool.${x}`),
        x === "pointer" ? "Esc" : KEYS[x],
      )}
      aria-label={t(`teach.tool.${x}`)}
      aria-keyshortcuts={x === "pointer" ? "Escape" : KEYS[x]?.toUpperCase()}
      onClick={() => pick(x)}
    >
      <Icon name={ICON[x]} size={24} />
    </button>
  );
  // The bar's order, with the shapes the site and the teacher keep folded into one place (where the first was).
  const shapes3 = tools.filter(isShape);
  const bar: (Tool | "shapes")[] = (["pointer", "select", ...tools] as Tool[]).flatMap((x) =>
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
          ref={typeBox}
          className="nb-teach-type"
          // A new box for each click, so it opens with its own text and takes the keyboard.
          key={typing.id}
          autoFocus
          rows={1}
          dir={typing.dir}
          defaultValue={typing.value}
          aria-label={t("teach.typeHere")}
          placeholder={t("teach.typeHere")}
          style={{
            // Its text starts where the click was: the box grows leftward in Arabic.
            ...(typing.dir === "rtl" ? { right: document.documentElement.clientWidth - typing.x } : { left: typing.x }),
            top: typing.y,
            color: tokenVar(typing.ink ?? ink),
            fontSize: typing.size ?? (width === WIDTHS[0] ? 24 : 36),
          }}
          onBlur={(e) => place(typing.id, e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              place(typing.id, e.currentTarget.value);
            } else if (e.key === "Escape") {
              openBox.current = 0;
              setTyping(null);
            }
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
            else markStart("tools");
          }}
        >
          <Icon name={open ? "forward" : "tools"} size={26} />
        </button>
        {/* The first time the bar opens, a short tour of its tools (staff only). */}
        {open && <ToolsTour />}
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
              {/* The screen-sharing view: what is meant for adults steps aside while the child watches. */}
              <button
                type="button"
                className="nb-teach-btn"
                aria-pressed={present}
                title={present ? t("present.off") : t("present.on")}
                aria-label={present ? t("present.off") : t("present.on")}
                onClick={() => setPresent(!present)}
              >
                <Icon name="share" size={24} />
              </button>
              <span className="nb-teach-sep" aria-hidden="true" />
              <TrafficLight />
              {chosen !== null && (
                <button
                  type="button"
                  className="nb-teach-btn"
                  title={keyed(t("teach.deleteChosen"), "Delete")}
                  aria-label={t("teach.deleteChosen")}
                  aria-keyshortcuts="Delete"
                  onClick={removeChosen}
                >
                  <Icon name="eraser" size={24} />
                </button>
              )}
            </div>
            <div className="nb-teach-foot">
              <button
                type="button"
                className="nb-teach-btn"
                title={keyed(t("teach.undo"), "Ctrl+Z")}
                aria-label={t("teach.undo")}
                aria-keyshortcuts="Control+Z"
                disabled={!past.length}
                onClick={undo}
              >
                <Icon name="undo" size={24} />
              </button>
              <button
                type="button"
                className="nb-teach-btn"
                title={keyed(t("teach.redo"), "Ctrl+Y")}
                aria-label={t("teach.redo")}
                aria-keyshortcuts="Control+Y Control+Shift+Z"
                disabled={!future.length}
                onClick={redo}
              >
                <Icon name="redo" size={24} />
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
        {open && INKED.includes(active) && (
          // Colours and width beside the bar, always in sight: not at the end of its scrolling list.
          <div className="nb-teach-sub">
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
            {/* A coloured word has no width to choose. */}
            {active !== "mark" && (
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
            )}
          </div>
        )}
      </aside>
    </>
  );
}
