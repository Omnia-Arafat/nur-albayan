"use client";

import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { pillVars } from "@/components/book/word";
import { dayKey, effortTotals, type LocalProfile } from "@/modules/progress/local";

type T = ReturnType<typeof useT>;

/** Reading time as people say it: "45 min", "3 h 12 min". */
export function duration(t: T, seconds: number) {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  return h ? t("effort.hm", { h: t.num(h), m: t.num(m % 60) }) : t("effort.min", { m: t.num(m) });
}

/** Days shown in the week's strip. */
const WEEK = 7;

/**
 * The learner's effort log: the time they have read, the words and the days, and this week day by day.
 * It shows what they have built, not how well they scored.
 */
export function EffortLog({ me }: { me: LocalProfile }) {
  const t = useT();
  const { locale } = useApp();
  const all = effortTotals(me);
  const weekday = new Intl.DateTimeFormat(locale.code, { weekday: "short" });
  const week = Array.from({ length: WEEK }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (WEEK - 1 - i));
    const e = me.effort[dayKey(d)] ?? { seconds: 0, words: 0 };
    return { key: dayKey(d), name: weekday.format(d), ...e };
  });
  const top = Math.max(60, ...week.map((d) => d.seconds));
  const stats = [
    { icon: "timer", pal: "peach", value: duration(t, all.seconds), label: "effort.time" },
    { icon: "book", pal: "mint", value: t.num(all.words), label: "effort.words" },
    { icon: "candle", pal: "salmon", value: t.num(all.days), label: "effort.days" },
  ];

  return (
    <section className="nb-card nb-anim-rise" aria-labelledby="nb-effort-title">
      <h2 className="nb-h2" id="nb-effort-title">
        {t("effort.title")}
      </h2>
      <p className="nb-sub">
        {all.words || all.seconds
          ? t("effort.sentence", { time: duration(t, all.seconds), words: t.num(all.words), days: t.num(all.days) })
          : t("effort.none")}
      </p>
      <div className="nb-grid nb-kpis nb-effort-kpis">
        {stats.map((k) => (
          <div key={k.label} className="nb-kpi" style={pillVars(k.pal)}>
            <Icon name={k.icon} size={30} tone={k.pal} />
            <b>{k.value}</b>
            <span>{t(k.label)}</span>
          </div>
        ))}
      </div>
      <h3 className="nb-h3">{t("effort.week")}</h3>
      <ol className="nb-effort-week nb-plain">
        {week.map((d) => (
          <li key={d.key} title={t("effort.dayTip", { time: duration(t, d.seconds), words: t.num(d.words) })}>
            <span className="nb-effort-bar" style={{ blockSize: 4 + Math.round((d.seconds / top) * 92) }} />
            <b>{d.seconds >= 60 ? t("effort.min", { m: t.num(Math.floor(d.seconds / 60)) }) : "·"}</b>
            <span className="nb-muted">{d.name}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
