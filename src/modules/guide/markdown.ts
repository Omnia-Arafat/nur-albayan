/**
 * A small Markdown reader for the site's own guide (seed/guide/*.md). It knows only what the guide uses:
 * headings (# to ####), paragraphs, "-" and numbered lists (nested by indentation), "---" rules, and
 * **bold**, *italic* and `code` inside a line. It returns plain data; nothing is ever read as HTML.
 */

export type Inline = { kind: "text" | "strong" | "em" | "code"; text: string };

export type ListItem = { content: Inline[]; children: List[] };
export type List = { kind: "list"; ordered: boolean; start: number; items: ListItem[] };

export type Heading = { kind: "heading"; level: 1 | 2 | 3 | 4; content: Inline[]; id: string };
export type Paragraph = { kind: "paragraph"; content: Inline[] };
export type Block = Heading | Paragraph | { kind: "rule" } | List;

const HEADING = /^(#{1,4})\s+(.*)$/;
const ITEM = /^(\s*)(?:([-*])|(\d+)[.)])\s+(.*)$/;
const RULE = /^\s*(?:-{3,}|\*{3,})\s*$/;

/** Splits one line into plain, bold, italic and code runs. An unclosed marker stays as plain text. */
export function inline(line: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`/g;
  let at = 0;
  for (let m = re.exec(line); m; m = re.exec(line)) {
    if (m.index > at) out.push({ kind: "text", text: line.slice(at, m.index) });
    if (m[1] !== undefined) out.push({ kind: "strong", text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: "em", text: m[2] });
    else out.push({ kind: "code", text: m[3] });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ kind: "text", text: line.slice(at) });
  return out;
}

/** Reads the guide into blocks. Level-2 headings get ids (s1, s2, …) so a contents list can link to them. */
export function parse(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  // The open lists, outermost first, each with the indentation of its items.
  let stack: { indent: number; list: List }[] = [];
  let sections = 0;
  let headings = 0;

  const flushPara = () => {
    if (para.length) blocks.push({ kind: "paragraph", content: inline(para.join(" ")) });
    para = [];
  };
  const closeLists = () => {
    stack = [];
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      flushPara();
      continue;
    }
    if (RULE.test(line)) {
      flushPara();
      closeLists();
      blocks.push({ kind: "rule" });
      continue;
    }
    const h = HEADING.exec(line);
    if (h) {
      flushPara();
      closeLists();
      const level = h[1].length as 1 | 2 | 3 | 4;
      headings += 1;
      const id = level === 2 ? `s${(sections += 1)}` : `h${headings}`;
      blocks.push({ kind: "heading", level, content: inline(h[2].trim()), id });
      continue;
    }
    const it = ITEM.exec(line);
    if (it) {
      flushPara();
      const indent = it[1].replace(/\t/g, "    ").length;
      const ordered = it[3] !== undefined;
      const item: ListItem = { content: inline(it[4].trim()), children: [] };
      while (stack.length && stack[stack.length - 1].indent > indent) stack.pop();
      const top = stack[stack.length - 1];
      if (top && top.indent === indent && top.list.ordered === ordered) {
        top.list.items.push(item);
      } else {
        const list: List = { kind: "list", ordered, start: ordered ? Number(it[3]) : 1, items: [item] };
        if (top && top.indent === indent) stack.pop();
        const parent = stack[stack.length - 1];
        if (parent) parent.list.items[parent.list.items.length - 1].children.push(list);
        else blocks.push(list);
        stack.push({ indent, list });
      }
      continue;
    }
    // A plain line right after a list item, indented, continues that item; otherwise it starts a paragraph.
    const top = stack[stack.length - 1];
    if (top && /^\s+/.test(line)) {
      const last = top.list.items[top.list.items.length - 1];
      last.content.push({ kind: "text", text: " " }, ...inline(line.trim()));
      continue;
    }
    closeLists();
    para.push(line.trim());
  }
  flushPara();
  return blocks;
}

/** The text of a run of inlines, without the markers. */
export const plain = (content: Inline[]) => content.map((c) => c.text).join("");
