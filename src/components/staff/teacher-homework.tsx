"use client";

import { PageHead } from "@/components/book/parts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";

import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { copyText } from "@/components/app/clipboard";
import { Icon } from "@/components/book/icon";
import { HomeworkAssign } from "@/components/screens/homework-assign";
import { HomeworkReview } from "@/components/staff/homework-review";
import { homeworkPath, localDay, statusOf, type HomeworkRow, type HomeworkStatus } from "@/modules/homework/shared";

/**
 * Recordings waiting to be heard first, for they wait on the teacher; then late, then still waiting, then done.
 */
const ORDER: HomeworkStatus[] = ["review", "late", "waiting", "done"];
/** Each state's mark beside its heading: a warning for late, a clock for waiting, a tick for done. */
const MARK: Record<HomeworkStatus, { icon: string; tone: string }> = {
  review: { icon: "mic", tone: "salmon" },
  late: { icon: "warning", tone: "salmon" },
  waiting: { icon: "timer", tone: "yellow" },
  done: { icon: "check", tone: "lime" },
};
const noop = () => () => {};

/**
 * Homework links grouped by state, each group under its own heading with a count: late first, then waiting, then
 * done. The waiting and late ones run by due day, the done ones newest first. Each row not yet done copies its
 * link again (a done one needs it no more).
 * `student` leaves out the learner column, for a list that belongs to one learner.
 */
export function HomeworkGroups({
  rows,
  student,
  level = 2,
  onSaid,
}: {
  rows: HomeworkRow[];
  student?: boolean;
  level?: 2 | 3;
  onSaid: (text: string) => void;
}) {
  const t = useT();
  const { locale, catalog } = useApp();
  const router = useRouter();
  const [hearing, setHearing] = useState<HomeworkRow | null>(null);
  const kindName = (h: HomeworkRow) =>
    h.audioMode !== "none"
      ? t(`homework.kind.${h.audioMode}`) + (h.review === "redo" && !h.submittedAt ? ` · ${t("homework.redoAsked")}` : "")
      : h.game === "challenge"
        ? t("homework.gameChallenge")
        : (catalog.games.find((x) => x.key === h.game)?.name ?? h.game);
  const nu = useNumbering();
  // "Late" depends on the teacher's own day, known only in the browser (the server may be in another time zone).
  const today = useSyncExternalStore(noop, localDay, () => null);
  const day = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium" });
  const time = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium", timeStyle: "short" });
  const dayName = (d: string) => day.format(new Date(`${d}T12:00:00`));
  const copy = async (h: HomeworkRow) => {
    const ok = await copyText(window.location.origin + homeworkPath(locale.code, h.token));
    onSaid(t(ok ? "homework.copiedFor" : "homework.copyFailed", { name: h.studentName, page: t.num(h.bookPage) }));
  };
  const state = (h: HomeworkRow): HomeworkStatus =>
    // Before the teacher's day is known nothing is late yet.
    statusOf(h, today ?? "");
  const H = level === 2 ? "h2" : "h3";
  const id = useId();

  return (
    <>
      {ORDER.map((status) => {
        const group = rows
          .filter((h) => state(h) === status)
          .sort((a, b) =>
            status === "done" ? (b.doneAt ?? "").localeCompare(a.doneAt ?? "") : a.dueOn.localeCompare(b.dueOn),
          );
        if (group.length === 0) return null;
        const title = t(`homework.group.${status}`, { n: t.num(group.length) });
        return (
          <div key={status} className={`nb-stack nb-hw-group nb-hw-${status}`}>
            <H className={level === 2 ? "nb-h2 nb-m0" : "nb-h3 nb-m0"} id={`${id}-${status}`}>
              <Icon name={MARK[status].icon} size={26} tone={MARK[status].tone} /> {title}
            </H>
            <div className="nb-scroll-x">
              {/* The heading names the table, so the screen reader does not say it twice. */}
              <table className="nb-table nb-table-wide nb-table-stack nb-hw-table" aria-labelledby={`${id}-${status}`}>
                <thead>
                  <tr>
                    {!student && <th scope="col">{t("homework.colStudent")}</th>}
                    <th scope="col">{t("homework.colPage")}</th>
                    <th scope="col">{t("homework.colGame")}</th>
                    <th scope="col">{t("homework.colDue")}</th>
                    {status === "done" ? (
                      <th scope="col">{t("homework.colDone")}</th>
                    ) : (
                      <th scope="col">{t("homework.colLink")}</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {group.map((h) => {
                    const page = (
                      <Link href={t.href(`/cards/${h.bookPage}`)}>
                        {t("cards.pageName", { page: t.num(h.bookPage) })}
                      </Link>
                    );
                    return (
                      <tr key={h.token}>
                        {student ? (
                          <th scope="row" data-label={t("homework.colPage")}>
                            {page}
                          </th>
                        ) : (
                          <>
                            <th scope="row">{h.studentName}</th>
                            <td data-label={t("homework.colPage")}>{page}</td>
                          </>
                        )}
                        <td data-label={t("homework.colGame")}>{kindName(h)}</td>
                        <td data-label={t("homework.colDue")}>{dayName(h.dueOn)}</td>
                        {status === "review" ? (
                          <td data-label={t("homework.colLink")}>
                            <button
                              type="button"
                              className="nb-btn nb-btn-ok nb-w-auto"
                              aria-label={t("homework.hearFor", { name: h.studentName, page: t.num(h.bookPage) })}
                              onClick={() => setHearing(h)}
                            >
                              {t("homework.hear")}
                            </button>
                          </td>
                        ) : status === "done" ? (
                          <td data-label={t("homework.colDone")}>
                            {h.doneAt && time.format(new Date(h.doneAt))}
                            {h.audioMode !== "none" && (
                              <>
                                {" "}
                                <button
                                  type="button"
                                  className="nb-btn nb-btn-quiet nb-w-auto"
                                  aria-label={t("homework.hearFor", { name: h.studentName, page: t.num(h.bookPage) })}
                                  onClick={() => setHearing(h)}
                                >
                                  {t("homework.result")}
                                </button>
                              </>
                            )}
                          </td>
                        ) : (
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
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {hearing && (
        <HomeworkReview row={hearing} onClose={() => setHearing(null)} onSaved={() => router.refresh()} />
      )}
    </>
  );
}

/**
 * Every homework link the teacher made, grouped by whether it is late, waiting or done (said in words), under the
 * form for a new one (any of the book's `pages`).
 */
export function TeacherHomework({ rows, pages }: { rows: HomeworkRow[]; pages: number[] }) {
  const t = useT();
  const router = useRouter();
  const [said, setSaid] = useState("");
  return (
    <div className="nb-stack-lg">
      <PageHead title={t("homework.pageTitle")} intro={t("homework.intro")}>
        <p className="nb-muted nb-m0" role="status">
          {said}
        </p>
      </PageHead>
      <section className="nb-card nb-anim-rise">
        <HomeworkAssign pages={pages} onMade={() => router.refresh()} />
      </section>
      <section className="nb-card nb-anim-rise nb-stack-lg">
        {rows.length === 0 ? (
          <p className="nb-m0">{t("homework.none")}</p>
        ) : (
          <HomeworkGroups rows={rows} onSaid={setSaid} />
        )}
      </section>
    </div>
  );
}
