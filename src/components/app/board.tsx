"use client";

import { useToolUse } from "@/components/app/usage";
import { useEffect, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Meter } from "@/components/book/parts";
import { pillVars, Word } from "@/components/book/word";

/**
 * The display board: a second window, shared with the learner in a video call (or shown on a projector), that shows
 * the word being read in the teacher's lesson, large. The two windows talk on this device only,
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
  // Said when the board joins a lesson, not on every card, so a screen reader is not talked over in the session.
  const status = (
    <p className={s ? "nb-sr-only" : "nb-muted nb-m0"} role="status">
      {s ? t("board.connected") : t("board.waitingStatus")}
    </p>
  );
  if (!s)
    return (
      <main className="nb-board nb-board-wait">
        <section className="nb-card nb-board-help" aria-labelledby="nb-board-title">
          <Icon name="columns" size={56} tone="lavender" />
          <h1 className="nb-h1 nb-m0" id="nb-board-title">
            {t("board.pageTitle")}
          </h1>
          <ol className="nb-board-steps">
            <li>{t("board.step1")}</li>
            <li>{t("board.step2")}</li>
            <li>{t("board.step3")}</li>
          </ol>
          {status}
          {/* A new tab, so this window stays the one shared with the learner. */}
          <a href={t.href("/cards")} target="_blank" rel="noopener" className="nb-btn nb-btn-ok nb-w-auto">
            <Icon name="cards" size={22} /> {t("board.toCards")}
          </a>
        </section>
      </main>
    );
  return (
    <main className="nb-board">
      <h1 className="nb-sr-only">{t("board.pageTitle")}</h1>
      {status}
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
