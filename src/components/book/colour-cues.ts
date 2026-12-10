/**
 * A second channel beside colour (display.colourCues), as suggested on the dataset's Itqan thread: in the book
 * colour carries the lesson (the letter one colour, its haraka another, the target letter a third), and a learner who
 * cannot tell red from green, or who cannot see, loses it. With the setting on, every coloured letter or mark drawn
 * by nur-bayan gets a line under it whose pattern names its colour (red solid, blue dashed, purple dotted...), and
 * a screen reader hears which letters are in which colour. Display only: the dataset is not changed.
 */

/** The theme's role variables a site-built card is painted with, by the book colour each one stands for. */
const ROLE_COLOUR: Record<string, string> = {
  "--nb-role-target": "red",
  "--nb-role-contrast": "blue",
  "--nb-role-secondary": "purple",
  "--nb-role-rule": "green",
  "--nb-role-separator": "green",
  "--nb-role-base": "ink",
};

/** A card colour (a dataset name, or a theme variable) as a book colour name: red, blue, ink... */
export function colourName(c: string): string {
  if (ROLE_COLOUR[c]) return ROLE_COLOUR[c];
  if (c.startsWith("--nb-color-")) return c.slice("--nb-color-".length).split("-")[0];
  return c;
}

/** Dash pattern per colour, in stroke widths; [] is a solid line, a 0.01 dash a round dot. Ink gets no line. */
const DASH: Record<string, number[]> = {
  red: [],
  blue: [3, 1.6],
  purple: [0.01, 1.9],
  green: [4, 1.3, 0.01, 1.3],
  cyan: [1.4, 1.4],
  teal: [1.4, 1.4],
  magenta: [6, 1.6],
  orange: [2.5, 1.2, 0.01, 1.2],
  olive: [0.01, 1.2, 0.01, 3],
};
/** Each colour present in a word gets its own row of line under it (a purple letter with a red haraka has two). */
const LANE = 0.11;
const extraFor = (lanes: number) => 0.14 + LANE * lanes;
const plain = (name: string) => name === "ink" || name === "black" || !(name in DASH);

/** Draws the cue lines under every word of `root` not yet marked. Safe to call again after a redraw. */
export function addCues(root: ParentNode) {
  const NS = "http://www.w3.org/2000/svg";
  root.querySelectorAll<SVGSVGElement>("svg.nb-qw:not([data-cued])").forEach((svg) => {
    svg.dataset.cued = "1";
    const vb = svg.viewBox.baseVal;
    const upem = vb.height / parseFloat(svg.style.height);
    if (!upem || !Number.isFinite(upem)) return;
    // Each coloured glyph's horizontal extent, by colour.
    const spans = new Map<string, { x0: number; x1: number; fill: string }[]>();
    svg.querySelectorAll<SVGPathElement>("path[data-colour]").forEach((path) => {
      const name = colourName(path.dataset.colour ?? "");
      if (plain(name)) return;
      const box = path.getBBox();
      if (!box.width) return;
      const tx = parseFloat((path.getAttribute("transform") ?? "").replace(/^translate\(\s*/, "")) || 0;
      const list = spans.get(name) ?? [];
      list.push({ x0: tx + box.x, x1: tx + box.x + box.width, fill: path.getAttribute("fill") ?? "currentColor" });
      spans.set(name, list);
    });
    if (!spans.size) return;
    // Room under the word for the line, below the descenders and kasras.
    const order = Object.keys(DASH);
    const lanes = [...spans.keys()].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const extra = upem * extraFor(lanes.length);
    const top = vb.y + vb.height;
    svg.dataset.cueExtra = String(extraFor(lanes.length));
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height + extra}`);
    svg.style.height = `${(vb.height + extra) / upem}em`;
    svg.style.verticalAlign = `${parseFloat(svg.style.verticalAlign || "0") - extra / upem}em`;
    const width = upem * 0.055;
    for (const [name, list] of spans) {
      const y = top + upem * (0.1 + LANE * lanes.indexOf(name));
      list.sort((a, b) => a.x0 - b.x0);
      // Neighbouring glyphs of one colour (a letter and its haraka, a syllable) share one line.
      const merged: typeof list = [];
      for (const s of list) {
        const last = merged[merged.length - 1];
        if (last && s.x0 <= last.x1 + upem * 0.08) last.x1 = Math.max(last.x1, s.x1);
        else merged.push({ ...s });
      }
      for (const s of merged) {
        const line = document.createElementNS(NS, "line");
        const pad = Math.min(upem * 0.04, (s.x1 - s.x0) / 4);
        line.setAttribute("x1", String(s.x0 + pad));
        line.setAttribute("x2", String(s.x1 - pad));
        line.setAttribute("y1", String(y));
        line.setAttribute("y2", String(y));
        line.setAttribute("stroke", s.fill);
        line.setAttribute("stroke-width", String(width));
        line.setAttribute("stroke-linecap", "round");
        const dash = DASH[name];
        if (dash.length) line.setAttribute("stroke-dasharray", dash.map((d) => d * width).join(" "));
        line.setAttribute("class", "nb-cue");
        svg.appendChild(line);
      }
    }
  });
}

/** Removes the cue lines (the setting turned off) and gives each word its own height back. */
export function removeCues(root: ParentNode) {
  root.querySelectorAll<SVGSVGElement>("svg.nb-qw[data-cued]").forEach((svg) => {
    const lines = svg.querySelectorAll("line.nb-cue");
    delete svg.dataset.cued;
    if (!lines.length) return;
    lines.forEach((l) => l.remove());
    // addCues made the word taller by cueExtra em: undo it.
    const add = Number(svg.dataset.cueExtra) || 0;
    delete svg.dataset.cueExtra;
    const vb = svg.viewBox.baseVal;
    const upem = vb.height / parseFloat(svg.style.height);
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height - upem * add}`);
    svg.style.height = `${(vb.height - upem * add) / upem}em`;
    svg.style.verticalAlign = `${parseFloat(svg.style.verticalAlign || "0") + add}em`;
  });
  root.querySelectorAll(".nb-cue-say").forEach((n) => n.remove());
}

/**
 * The card's colours in words for a screen reader: each run of letters in one colour, with its colour's name
 * ("red: أَ, blue: مَ"). A run of marks alone (a red haraka on a black letter) is read with its letter.
 */
export function cueText(
  card: { text: string; colours?: unknown },
  say: (colour: string, text: string) => string,
  sep: string,
): string {
  const chars = Array.from(card.text);
  const colour: (string | undefined)[] = [];
  const kind: (string | undefined)[] = [];
  for (const [i, k, c] of (card.colours as [number, string, string][] | undefined) ?? []) {
    colour[i] = colourName(c);
    kind[i] = k;
  }
  const runs: { name: string; text: string }[] = [];
  let i = 0;
  while (i < chars.length) {
    const name = colour[i];
    if (!name || plain(name)) {
      i++;
      continue;
    }
    let j = i;
    while (j < chars.length && colour[j] === name) j++;
    let start = i;
    if (kind[i] === "mark") while (start > 0 && kind[start] === "mark") start--;
    runs.push({ name, text: chars.slice(start, j).join("") });
    i = j;
  }
  return runs.map((r) => say(r.name, r.text)).join(sep);
}
