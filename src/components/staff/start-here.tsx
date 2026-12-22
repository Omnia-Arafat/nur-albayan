"use client";

import Link from "@/components/app/link";
import { useSyncExternalStore } from "react";

import { useT } from "@/components/app/app-data";
import { START_KEY } from "@/components/app/tour";
import { Icon } from "@/components/book/icon";

/** The steps a new teacher's dashboard lists: what each is, and where to do it (none: right here). */
const STEPS = [
  { key: "student", href: null },
  { key: "read", href: "/cards" },
  { key: "game", href: "/games" },
  { key: "tools", href: "/cards" },
  { key: "homework", href: "/cards" },
] as const;
type Step = (typeof STEPS)[number]["key"];

// What this device remembers (a game tried, the tools opened, a homework sent, the list hidden), as one string so the
// screen redraws when any of it changes.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};
function snapshot(): string {
  try {
    return ["game", "tools", "homework", "hidden"]
      .map((k) => (window.localStorage.getItem(START_KEY + k) ? k : ""))
      .join(",");
  } catch {
    return "hidden";
  }
}

/**
 * "Start here" on a new teacher's dashboard: five first steps that tick themselves as they are done (students added
 * and pages read come from the dashboard's own figures; the rest from this device). The teacher hides it when they
 * like; it comes back with the tours (settings).
 */
export function StartHere({ students, read }: { students: boolean; read: boolean }) {
  const t = useT();
  const kept = useSyncExternalStore(subscribe, snapshot, () => "hidden").split(",");
  if (kept.includes("hidden")) return null;
  const done: Record<Step, boolean> = {
    student: students,
    read,
    game: kept.includes("game"),
    tools: kept.includes("tools"),
    homework: kept.includes("homework"),
  };
  const n = STEPS.filter((s) => done[s.key]).length;
  const hide = () => {
    try {
      window.localStorage.setItem(`${START_KEY}hidden`, "1");
    } catch {
      /* not kept: it shows again next time */
    }
    for (const l of listeners) l();
  };
  return (
    <section className="nb-card nb-start nb-anim-rise nb-adult nb-no-print" aria-labelledby="nb-start-title">
      <div className="nb-spread">
        <h2 className="nb-h2 nb-m0" id="nb-start-title">
          {t("start.title")}
        </h2>
        <span className="nb-muted nb-nowrap-text">{t("start.count", { n: t.num(n), total: t.num(STEPS.length) })}</span>
      </div>
      {n === STEPS.length && <p className="nb-m0">{t("start.allDone")}</p>}
      <ol className="nb-start-list">
        {STEPS.map((s) => (
          <li key={s.key} className={done[s.key] ? "done" : undefined}>
            <Icon name={done[s.key] ? "check" : "flag"} size={24} tone={done[s.key] ? "lime" : "gray"} />
            <span className="nb-grow">
              <b>{t(`start.${s.key}`)}</b>
              <span className="nb-sr-only">
                {t("a11y.sep")}
                {t(done[s.key] ? "start.isDone" : "start.isLeft")}
              </span>
              <small className="nb-muted">{t(`start.${s.key}Hint`)}</small>
            </span>
            {!done[s.key] && s.href && (
              <Link
                href={t.href(s.href)}
                className="nb-btn nb-btn-soft nb-w-auto"
                aria-label={t("start.goTo", { step: t(`start.${s.key}`) })}
              >
                {t("start.go")}
              </Link>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="nb-btn nb-btn-quiet nb-w-auto nb-self-start" onClick={hide}>
        {t("start.hide")}
      </button>
    </section>
  );
}
