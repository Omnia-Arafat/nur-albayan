"use client";

import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { pillVars } from "@/components/book/word";
import {
  cheerKey,
  type LogEntry,
  type Measure,
  personalBests,
  perSession,
  sessionCompare,
  stretch,
  type Totals,
} from "@/modules/progress/records";

type T = ReturnType<typeof useT>;
type Row = { label: string; v: Pick<Totals, "points" | "right" | "wrong" | "accuracy"> & { sessions?: number } };

const asRow = (e: LogEntry) => ({ ...e, accuracy: e.right + e.wrong ? e.right / (e.right + e.wrong) : 0 });

/**
 * One table for every comparison: a row per session or stretch. The measured column carries a bar drawn
 * behind its number (hidden from screen readers: the number is said), so the table is the chart.
 */
function CompareTable({
  rows,
  caption,
  labelledBy,
  measure,
  sessions = false,
}: {
  rows: Row[];
  /** Said before the table, unless a heading just above already names it (labelledBy). */
  caption?: string;
  labelledBy?: string;
  measure: Measure;
  sessions?: boolean;
}) {
  const t = useT();
  const top = Math.max(1, ...rows.map((r) => r.v[measure]));
  const bar = (n: number) => (
    <span className="nb-cmp-bar" aria-hidden="true" style={{ inlineSize: Math.max(4, Math.round((n / top) * 96)) }} />
  );
  const cols: { key: string; cell: (r: Row) => React.ReactNode }[] = [
    ...(sessions ? [{ key: "summary.colSessions", cell: (r: Row) => t.num(r.v.sessions ?? 0) }] : []),
    ...(measure === "points"
      ? [
          {
            key: "summary.colPoints",
            cell: (r: Row) => (
              <>
                {bar(r.v.points)}
                <span>{t.num(r.v.points)}</span>
              </>
            ),
          },
        ]
      : []),
    {
      key: "summary.colRight",
      cell: (r: Row) =>
        measure === "right" ? (
          <>
            {bar(r.v.right)}
            <span>{t.num(r.v.right)}</span>
          </>
        ) : (
          t.num(r.v.right)
        ),
    },
    { key: "summary.colAccuracy", cell: (r: Row) => t.pct(r.v.accuracy) },
    { key: "summary.colWrong", cell: (r: Row) => t.num(r.v.wrong) },
  ];
  return (
    <div className="nb-scroll-x">
      <table className="nb-table nb-table-stack nb-cmp" aria-labelledby={labelledBy}>
        {caption && <caption className="nb-sr-only">{caption}</caption>}
        <thead>
          <tr>
            <th scope="col">
              <span className="nb-sr-only">{t("summary.colWhen")}</span>
            </th>
            {cols.map((c) => (
              <th key={c.key} scope="col">
                {t(c.key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              {cols.map((c) => (
                <td key={c.key} data-label={t(c.key)}>
                  <span className="nb-cmp-cell">{c.cell(r)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function cheer(t: T, entry: LogEntry, log: LogEntry[], measure: Measure) {
  const c = cheerKey(entry, sessionCompare(log, entry, measure), measure);
  return t(c.key, { n: c.n ?? 0 });
}

/** After a lesson: this session beside the last one and the sessions of the week and month before it. */
export function SessionRecap({ log, hideScores }: { log: LogEntry[]; hideScores: boolean }) {
  const t = useT();
  const entry = log.at(-1);
  if (!entry) return null;
  const measure: Measure = hideScores ? "right" : "points";
  const cmp = sessionCompare(log, entry, measure);
  const rows: Row[] = [
    { label: t("summary.thisSession"), v: asRow(entry) },
    ...(cmp.prev ? [{ label: t("summary.lastSession"), v: asRow(cmp.prev) }] : []),
    ...(cmp.week.sessions > 1 ? [{ label: t("summary.weekAvg", { n: cmp.week.sessions }), v: cmp.week }] : []),
    ...(cmp.month.sessions > Math.max(1, cmp.week.sessions)
      ? [{ label: t("summary.monthAvg", { n: cmp.month.sessions }), v: cmp.month }]
      : []),
  ];
  return (
    <section className="nb-card nb-anim-rise" aria-labelledby="nb-summary-title" style={{ animationDelay: "80ms" }}>
      <h2 className="nb-h2" id="nb-summary-title">
        {t("summary.title")}
      </h2>
      <p className="nb-band nb-m0" style={pillVars(cmp.best ? "yellow" : "mint")}>
        <Icon name={cmp.best ? "crown" : "star"} size={26} tone={cmp.best ? "yellow" : "mint"} />{" "}
        <b>{cheer(t, entry, log, measure)}</b>
      </p>
      {rows.length > 1 && <CompareTable rows={rows} caption={t("summary.caption")} measure={measure} />}
    </section>
  );
}

/** «أرقامي القياسية»: the best day and session so far, and this week and month beside the ones before. */
export function PersonalRecords({ log, hideScores }: { log: LogEntry[]; hideScores: boolean }) {
  const t = useT();
  const { locale } = useApp();
  const measure: Measure = hideScores ? "right" : "points";
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, {
    day: "numeric",
    month: "long",
  });
  const { bestDay, bestSession } = personalBests(log, measure);
  const week = stretch(log, 7);
  const month = stretch(log, 30);
  const unit = (n: number) => t(measure === "points" ? "records.points" : "records.words", { n });
  const kpis = [
    bestDay && {
      icon: "crown",
      pal: "yellow",
      label: t("records.bestDay"),
      value: unit(bestDay.totals[measure]),
      sub: date.format(new Date(`${bestDay.day}T12:00:00`)),
    },
    bestSession && {
      icon: "star",
      pal: "peach",
      label: t("records.bestSession"),
      value: unit(bestSession[measure]),
      sub: t("records.onPage", { page: t.num(bestSession.page), date: date.format(new Date(bestSession.at)) }),
    },
    {
      icon: "candle",
      pal: "mint",
      label: t("records.thisWeek"),
      value: unit(week.now[measure]),
      sub: t("records.lastWeekWas", { v: unit(week.before[measure]) }),
    },
  ].filter((k): k is NonNullable<typeof k> => !!k);
  const up = week.now[measure] > week.before[measure];
  return (
    <section className="nb-card nb-anim-rise" aria-labelledby="nb-records-title">
      <h2 className="nb-h2" id="nb-records-title">
        {t("records.title")}
      </h2>
      {log.length === 0 ? (
        <p className="nb-sub nb-m0">{t("records.none")}</p>
      ) : (
        <>
          <p className="nb-sub">
            {week.now.sessions === 0
              ? t("records.restWeek")
              : up && week.before.sessions > 0
                ? t("records.upWeek")
                : t("records.keepWeek", { n: week.now.sessions })}
          </p>
          <div className="nb-grid nb-kpis nb-effort-kpis">
            {kpis.map((k) => (
              <div key={k.label} className="nb-kpi" style={pillVars(k.pal)}>
                <Icon name={k.icon} size={30} tone={k.pal} />
                <b>{k.value}</b>
                <span>{k.label}</span>
                <span className="nb-muted nb-small">{k.sub}</span>
              </div>
            ))}
          </div>
          <h3 className="nb-h3" id="nb-records-compare">
            {t("records.compare")}
          </h3>
          <CompareTable
            labelledBy="nb-records-compare"
            measure={measure}
            sessions
            rows={[
              { label: t("records.thisWeek"), v: week.now },
              { label: t("records.lastWeek"), v: week.before },
              { label: t("records.thisMonth"), v: month.now },
              { label: t("records.lastMonth"), v: month.before },
            ]}
          />
        </>
      )}
    </section>
  );
}

/** The signed change, as a teacher reads it: +12, −3, or = . */
const delta = (t: T, n: number, pct = false) =>
  n === 0 ? "=" : `${n > 0 ? "+" : "−"}${pct ? t.pct(Math.abs(n)) : t.num(Math.abs(n))}`;

/** For the teacher: the last session, week and month beside the ones before them, with the change in words. */
export function ProgressCompare({ log }: { log: LogEntry[] }) {
  const t = useT();
  if (!log.length)
    return (
      <section className="nb-card nb-anim-rise" aria-labelledby="nb-compare-title">
        <h2 className="nb-h2" id="nb-compare-title">
          {t("records.teacherTitle")}
        </h2>
        <p className="nb-muted nb-m0">{t("records.teacherNone")}</p>
      </section>
    );
  const last = log.at(-1)!;
  const prev = log.at(-2);
  const week = stretch(log, 7);
  const month = stretch(log, 30);
  const change = (a: Totals, b: Totals) =>
    t("records.change", {
      points: delta(t, a.points - b.points),
      accuracy: delta(t, a.accuracy - b.accuracy, true),
      wrong: delta(t, a.wrong - b.wrong),
    });
  const one = (e: LogEntry) => ({ sessions: 1, ...asRow(e) });
  return (
    <section className="nb-card nb-anim-rise" aria-labelledby="nb-compare-title">
      <h2 className="nb-h2" id="nb-compare-title">
        {t("records.teacherTitle")}
      </h2>
      <ul className="nb-plain nb-stack">
        {prev && (
          <li>
            <b>{t("records.vsSession")}</b> {change(one(last), one(prev))}
          </li>
        )}
        {week.before.sessions > 0 && week.now.sessions > 0 && (
          <li>
            <b>{t("records.vsWeek")}</b> {change(perSession(week.now), perSession(week.before))}
          </li>
        )}
        {month.before.sessions > 0 && month.now.sessions > 0 && (
          <li>
            <b>{t("records.vsMonth")}</b> {change(perSession(month.now), perSession(month.before))}
          </li>
        )}
      </ul>
      <CompareTable
        labelledBy="nb-compare-title"
        measure="points"
        sessions
        rows={[
          { label: t("records.lastSession"), v: one(last) },
          ...(prev ? [{ label: t("records.sessionBefore"), v: one(prev) }] : []),
          { label: t("records.thisWeek"), v: week.now },
          { label: t("records.lastWeek"), v: week.before },
          { label: t("records.thisMonth"), v: month.now },
          { label: t("records.lastMonth"), v: month.before },
        ]}
      />
      <p className="nb-muted nb-small nb-m0">{t("records.teacherNote")}</p>
    </section>
  );
}
