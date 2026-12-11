"use client";

import { useToolUse } from "@/components/app/usage";
import { Fragment } from "react";

import { useT } from "@/components/app/app-data";
import type { Block, Heading, Inline, List } from "@/modules/guide/markdown";

/** The user guide (seed/guide/<locale>.md), read on the server and shown here with a contents list. */
export function Guide({ blocks, lang, dir }: { blocks: Block[]; lang: string; dir: "rtl" | "ltr" }) {
  useToolUse("guide");
  const t = useT();
  const sections = blocks.filter((b): b is Heading => b.kind === "heading" && b.level === 2);
  const [title, ...rest] = blocks[0]?.kind === "heading" && blocks[0].level === 1 ? blocks : [null, ...blocks];
  return (
    <main className="nb-page nb-guide" lang={lang} dir={dir}>
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">
          {title && title.kind === "heading" ? <Runs content={title.content} /> : t("guide.title")}
        </h1>
        {sections.length > 0 && (
          <nav aria-label={t("guide.contents")} className="nb-guide-toc">
            <h2 className="nb-h2" id="nb-guide-contents" tabIndex={-1}>
              {t("guide.contents")}
            </h2>
            <ol className="nb-guide-toc-list">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>
                    <Runs content={s.content} />
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </section>
      <article className="nb-card nb-guide-body">
        {rest.map((b, i) =>
          b ? (
            <Fragment key={i}>
              {/* A long guide: before each section after the first, a way back up to the contents. */}
              {sections.length > 0 && b.kind === "heading" && b.level === 2 && b !== sections[0] && (
                <p className="nb-guide-up">
                  <a href="#nb-guide-contents">↑ {t("guide.toContents")}</a>
                </p>
              )}
              <BlockView block={b} />
            </Fragment>
          ) : null,
        )}
      </article>
    </main>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "heading": {
      const H = (["h1", "h2", "h3", "h4"] as const)[block.level - 1];
      return (
        <H id={block.id} className={`nb-guide-h${block.level}`} tabIndex={-1}>
          <Runs content={block.content} />
        </H>
      );
    }
    case "paragraph":
      return (
        <p>
          <Runs content={block.content} />
        </p>
      );
    case "rule":
      return <hr className="nb-guide-rule" />;
    case "list":
      return <ListView list={block} />;
  }
}

function ListView({ list }: { list: List }) {
  const items = list.items.map((it, i) => (
    <li key={i}>
      <Runs content={it.content} />
      {it.children.map((c, j) => (
        <ListView key={j} list={c} />
      ))}
    </li>
  ));
  return list.ordered ? <ol start={list.start}>{items}</ol> : <ul>{items}</ul>;
}

function Runs({ content }: { content: Inline[] }) {
  return content.map((c, i) =>
    c.kind === "strong" ? (
      <strong key={i}>{c.text}</strong>
    ) : c.kind === "em" ? (
      <em key={i}>{c.text}</em>
    ) : c.kind === "code" ? (
      <code key={i}>{c.text}</code>
    ) : (
      c.text
    ),
  );
}
