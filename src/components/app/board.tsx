"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Meter } from "@/components/book/parts";
import { pillVars, Word } from "@/components/book/word";

/**
 * The classroom board: a second window (on a projector or a big screen) that shows the word being read
 * in a teacher's session, large enough for the whole class. The two windows talk on this device only,
 * so it works offline and nothing about the session leaves the teacher's computer.
 */
const CHANNEL = "nur-albayan.board";

export type BoardState = {
  student: string;
  n: number;
  total: number;
  card: {
    segments: { text: string; role: string }[];
    script: "naskh" | "uthmani";
    palette: string;
    /** The nur-albayan-dataset card id, drawn as the book prints it. */
    nur?: string | null;
  } | null;
  accuracy: number | null;
};

/** Sends the session's state to any open board (and answers a board that just opened). */
export function useBoardSender(state: BoardState | null) {
  useEffect(() => {
    if (!state || typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage(state);
    ch.onmessage = (e) => e.data === "hello" && ch.postMessage(state);
    return () => ch.close();
  }, [state]);
}

export function Board() {
  useToolUse("board");
  const t = useT();
  const [s, setS] = useState<BoardState | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e: MessageEvent<BoardState | string>) => typeof e.data === "object" && setS(e.data);
    ch.postMessage("hello");
    return () => ch.close();
  }, []);
  if (!s)
    return (
      <main className="nb-board nb-board-wait">
        <section className="nb-card nb-board-guide nb-anim-rise" aria-labelledby="nb-board-heading">
          <div className="nb-board-guide-head">
            <Icon name="book" size={56} tone="lavender" />
            <h1 id="nb-board-heading" className="nb-h1 nb-m0">
              {t("board.pageTitle")}
            </h1>
            <p className="nb-muted nb-m0">{t("board.subtitle")}</p>
          </div>
          <ol className="nb-board-steps" aria-label={t("board.stepsLabel")}>
            <li>{t("board.step1")}</li>
            <li>{t("board.step2")}</li>
            <li>{t("board.step3")}</li>
          </ol>
          <p className="nb-board-status nb-m0" role="status">
            {t("board.waiting")}
          </p>
          <div className="nb-row nb-row-btns nb-center">
            <a href={t.href("/cards")} target="_blank" rel="noreferrer" className="nb-btn nb-btn-ok">
              <Icon name="cards" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
              {t("board.openCardsTab")}
            </a>
            <Link href={t.href("/cards")} className="nb-btn nb-btn-soft">
              <Icon name="back" size={20} tone="lavender" /> {t("board.toCards")}
            </Link>
          </div>
        </section>
      </main>
    );
  return (
    <main className="nb-board">
      <h1 className="nb-sr-only">{t("board.pageTitle")}</h1>
      <div className="nb-spread nb-board-top">
        <b>{s.student}</b>
        <span>{t("lesson.cardOf", { n: Math.min(s.n, s.total), total: s.total })}</span>
      </div>
      <Meter
        value={s.total ? (s.n - (s.card ? 1 : 0)) / s.total : 0}
        label={t("lesson.cardOf", { n: Math.min(s.n, s.total), total: s.total })}
      />
      {s.card ? (
        <div
          key={`${s.n}`}
          className="nb-board-word nb-fit nb-anim-pop"
          style={{
            ...pillVars(s.card.palette),
            fontFamily: s.card.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
          }}
        >
          <Word segments={s.card.segments} card={s.card.nur} />
        </div>
      ) : (
        <div className="nb-board-done nb-anim-pop">
          <Icon name="trophy" size={96} tone="yellow" />
          {s.accuracy != null && <b>{t.pct(s.accuracy)}</b>}
        </div>
      )}
    </main>
  );
}

/** Opens the board in its own window (or brings it forward). */
export const openBoard = (href: string) => window.open(href, "nur-albayan-board", "popup");
