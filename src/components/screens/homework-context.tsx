"use client";

import { createContext, useContext, useEffect, useRef } from "react";

import { useT } from "@/components/app/app-data";

export type HomeworkOf = { token: string; student: string };

/** Set while a word game is played from a homework link: the game plays every word and nothing links away. */
export const HomeworkContext = createContext<HomeworkOf | null>(null);
export const useHomework = () => useContext(HomeworkContext);

/** Marks the homework done the first time its game is finished (a failed send is tried again on the next finish). */
export function useHomeworkDone(finished: boolean) {
  const homework = useHomework();
  const sent = useRef(false);
  useEffect(() => {
    if (!homework || !finished || sent.current) return;
    sent.current = true;
    void fetch(`/api/v1/homework/${homework.token}/done`, { method: "POST" }).catch(() => {
      sent.current = false;
    });
  }, [homework, finished]);
}

/** The line under a word game played as homework: whose it is, and that finishing it hands it in. */
export function HomeworkHead() {
  const homework = useHomework();
  const t = useT();
  if (!homework) return null;
  return (
    <div className="nb-homework-head">
      <p className="nb-m0">
        <b>{t("homework.for", { name: homework.student })}</b> {t("homework.gameHowTo")}
      </p>
    </div>
  );
}

/** A note said once the homework's game is finished. */
export function HomeworkDoneNote({ finished }: { finished: boolean }) {
  const homework = useHomework();
  const t = useT();
  if (!homework || !finished) return null;
  return (
    <p className="nb-homework-done nb-m0" role="status">
      {t("homework.doneNote")}
    </p>
  );
}
