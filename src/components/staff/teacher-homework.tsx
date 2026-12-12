"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { Tag } from "@/components/book/parts";
import { copyLink } from "@/components/screens/homework-assign";
import { homeworkPath, localDay, statusOf, type HomeworkRow, type HomeworkStatus } from "@/modules/homework/shared";

const TONE: Record<HomeworkStatus, string> = { done: "lime", waiting: "sky", late: "salmon" };
const noop = () => () => {};

/**
 * Every homework link the teacher made: the learner, the page, the due day and whether it is done, waiting or late
 * (said in words, not by colour alone), each with a button to copy its link again.
 */
export function TeacherHomework({ rows }: { rows: HomeworkRow[] }) {
  const t = useT();
  const { locale, catalog } = useApp();
  const gameName = (g: HomeworkRow["game"]) =>
    g === "challenge" ? t("homework.gameChallenge") : (catalog.games.find((x) => x.key === g)?.name ?? g);
  const nu = useNumbering();
  // "Late" depends on the teacher's own day, known only in the browser (the server may be in another time zone).
  const today = useSyncExternalStore(noop, localDay, () => null);
  const [said, setSaid] = useState("");
  const day = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium" });
  const time = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium", timeStyle: "short" });
  const dayName = (d: string) => day.format(new Date(`${d}T12:00:00`));
  const copy = async (h: HomeworkRow) => {
    const ok = await copyLink(window.location.origin + homeworkPath(locale.code, h.token));
    setSaid(t(ok ? "homework.copiedFor" : "homework.copyFailed", { name: h.studentName, page: t.num(h.bookPage) }));
  };

  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("homework.pageTitle")}</h1>
        <p className="nb-sub nb-m0">{t("homework.intro")}</p>
        <p className="nb-muted nb-m0" role="status">
          {said}
        </p>
      </section>
      <section className="nb-card nb-anim-rise">
        {rows.length === 0 ? (
          <p className="nb-m0">{t("homework.none")}</p>
        ) : (
          <div className="nb-scroll-x">
            <table className="nb-table nb-table-wide nb-table-stack">
              <caption className="nb-sr-only">{t("homework.pageTitle")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("homework.colStudent")}</th>
                  <th scope="col">{t("homework.colPage")}</th>
                  <th scope="col">{t("homework.colGame")}</th>
                  <th scope="col">{t("homework.colDue")}</th>
                  <th scope="col">{t("homework.colStatus")}</th>
                  <th scope="col">{t("homework.colLink")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => {
                  const status = today ? statusOf(h, today) : h.doneAt ? "done" : "waiting";
                  return (
                    <tr key={h.token}>
                      <th scope="row">{h.studentName}</th>
                      <td data-label={t("homework.colPage")}>
                        <Link href={t.href(`/cards/${h.bookPage}`)}>
                          {t("cards.pageName", { page: t.num(h.bookPage) })}
                        </Link>
                      </td>
                      <td data-label={t("homework.colGame")}>{gameName(h.game)}</td>
                      <td data-label={t("homework.colDue")}>{dayName(h.dueOn)}</td>
                      <td data-label={t("homework.colStatus")}>
                        <Tag palette={TONE[status]}>{t(`homework.status.${status}`)}</Tag>
                        {h.doneAt && (
                          <span className="nb-muted">
                            {" "}
                            {t("homework.doneAt", { when: time.format(new Date(h.doneAt)) })}
                          </span>
                        )}
                      </td>
                      <td data-label={t("homework.colLink")}>
                        <button
                          type="button"
                          className="nb-btn nb-btn-soft nb-w-auto"
                          aria-label={t("homework.copyFor", { name: h.studentName, page: t.num(h.bookPage) })}
                          onClick={() => void copy(h)}
                        >
                          {t("homework.copy")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
