"use client";

import { Fragment } from "react";

import { useDir } from "@/components/app/keys";
import { Tag } from "@/components/book/parts";
import { Word } from "@/components/book/word";
import type { RuleSlide } from "@/modules/content/rules";

/** One rule slide: the rule built as a sum of coloured words (ba + alif = baa), then the line that says it. */
export function RuleSlideView({ slide }: { slide: RuleSlide }) {
  const dir = useDir();
  return (
    <div className="nb-slide">
      {slide.title && (
        <h2 className="nb-h2 nb-m0" dir={dir}>
          {slide.title}
        </h2>
      )}
      <div className="nb-slide-sum" dir="rtl" lang="ar">
        {slide.lines.map((line, l) => (
          <div key={l} className="nb-slide-line">
            {line.map((p, k) => (
              <Fragment key={k}>
                {"word" in p ? (
                  <span className="nb-slide-word">
                    <Word segments={p.word} />
                  </span>
                ) : "op" in p ? (
                  <span className={`nb-slide-op${p.quiet ? " quiet" : ""}`} aria-hidden="true">
                    {p.op}
                  </span>
                ) : (
                  <Tag palette="lime">{p.label}</Tag>
                )}
              </Fragment>
            ))}
          </div>
        ))}
      </div>
      <p className="nb-slide-text nb-m0" dir={dir}>
        {slide.text}
      </p>
    </div>
  );
}
