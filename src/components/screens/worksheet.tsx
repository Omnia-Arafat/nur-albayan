"use client";

import { PrintButton } from "@/components/book/parts";
import { useToolUse } from "@/components/app/usage";
import { useMemo, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Pill, type Run } from "@/components/book/word";
import type { NurCard } from "@/modules/content/service";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";
import { seededShuffle } from "@/lib/random";

import { StageBar, useStageFocus } from "./stage";

type SheetWord = { id: string; segments: Run[]; script: "naskh" | "uthmani"; card: NurCard | null };
type Kind = "table" | "cut";

/** Long passages are printed smaller in the table and left out of the cards to cut. */
const long = (w: SheetWord) => w.segments.map((s) => s.text).join("").length > 40;

/**
 * A page's worksheet for the classroom or home, without a screen: its words in a new order each time, as a
 * table with a right and an again box for each word (and the total, the teacher's notes and a parent's signature), or as
 * large cards to cut out.
 */
export function Worksheet({ page, title, words }: { page: number; title: string; words: SheetWord[] }) {
  useToolUse("worksheet");
  useStageFocus();
  const t = useT();
  const { locale } = useApp();
  const me = active(useDevice());
  const [kind, setKind] = useState<Kind>("table");
  const [seed, setSeed] = useState(page);
  const order = useMemo(() => seededShuffle(words, seed), [words, seed]);
  const cut = order.filter((w) => !long(w));
  const palettes = ["peach", "sky", "lime", "lavender", "mint", "yellow", "pink"];
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, { dateStyle: "long" });

  return (
    <main className="nb-page nb-narrow nb-lesson nb-focus nb-sheet-page">
      {/* The lesson's stage on screen only: back to the page's menu. */}
      <div className="nb-no-print">
        <StageBar back={{ label: t("cards.backToMenu"), href: t.href(`/cards/${page}`) }} />
      </div>
      <div className="nb-sheet-controls nb-no-print">
        <Seg
          label={t("sheet.kind")}
          value={kind}
          options={[
            { value: "table", label: t("sheet.table") },
            { value: "cut", label: t("sheet.cut") },
          ]}
          onChange={setKind}
        />
        <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => setSeed(seed + 1)}>
          <Icon name="review" size={20} /> {t("sheet.shuffle")}
        </button>
        <PrintButton main icon="sheet" label={t("sheet.print")} />
      </div>

      <article className="nb-sheet" data-kind={kind}>
        <header className="nb-sheet-head">
          <div>
            <p className="nb-sheet-brand">{t("brand.name")}</p>
            <h1 className="nb-sheet-title">
              {t("sheet.heading", { page })}
              <span className="nb-book-text" lang="ar">
                {" · "}
                {title}
              </span>
            </h1>
          </div>
          {kind === "table" && (
            <div className="nb-sheet-fields">
              <span>
                {t("sheet.name")} <b dir="auto">{me?.name ?? ""}</b>
              </span>
              <span>
                {t("sheet.date")} <b>{date.format(new Date())}</b>
              </span>
            </div>
          )}
        </header>

        {kind === "table" ? (
          <>
            <table className="nb-sheet-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t("sheet.word")}</th>
                  <th scope="col">
                    <Icon name="check" size={20} /> {t("sheet.rightHead")}
                  </th>
                  <th scope="col">
                    <Icon name="cross" size={20} /> {t("sheet.againHead")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {order.map((w, i) => (
                  <tr key={w.id}>
                    <td>{t.num(i + 1)}</td>
                    <td className={`nb-sheet-word${long(w) ? " nb-sheet-long" : ""}`}>
                      <Pill
                        segments={w.segments}
                        script={w.script}
                        card={w.card}
                        palette={palettes[i % palettes.length]}
                        size={long(w) ? 24 : 40}
                      />
                    </td>
                    <td>
                      <span className="nb-sheet-box" aria-hidden="true" />
                    </td>
                    <td>
                      <span className="nb-sheet-box" aria-hidden="true" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer className="nb-sheet-foot">
              <p>{t("sheet.total", { total: t.num(order.length) })}</p>
              <p>{t("sheet.notes")}</p>
              <span className="nb-sheet-lines" aria-hidden="true" />
              <p>{t("sheet.parent")}</p>
            </footer>
          </>
        ) : (
          <ul className="nb-sheet-cut nb-plain">
            {cut.map((w, i) => (
              <li key={w.id}>
                <Pill
                  segments={w.segments}
                  script={w.script}
                  card={w.card}
                  palette={palettes[i % palettes.length]}
                  size={44}
                />
              </li>
            ))}
          </ul>
        )}
      </article>
    </main>
  );
}
