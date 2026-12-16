"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { ReportIssue } from "@/components/app/report-issue";
import { useTeachView } from "@/components/app/teach-view";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { NumberNav } from "@/components/book/number-nav";
import { Meter, Num } from "@/components/book/parts";
import { PraiseBar } from "@/components/book/praise";
import { pillVars } from "@/components/book/word";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

/**
 * The stage every reading screen shares: the cards challenge and the games. One bar on top (back, the page box,
 * a menu of this screen's choices, the score, praise, report and the learner, with a thin progress line), the
 * site header stepped aside, and a question before leaving a round half done. A change here changes them all.
 */

/** The screen is its own stage: the site header and its announcement step aside for the stage bar. */
export function useStageFocus(on = true) {
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    root.dataset.focus = "stage";
    return () => {
      delete root.dataset.focus;
    };
  }, [on]);
}

/** Leaving a round half done asks first. `guard` wraps a move away; `guardLink` an anchor's click. */
export function useLeaveGuard(busy: boolean) {
  const router = useRouter();
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const guard = (go: () => void) => (busy ? setLeaving(() => go) : go());
  const guardLink = (href: string) => (e: React.MouseEvent) => {
    if (!busy) return;
    e.preventDefault();
    setLeaving(() => () => router.push(href));
  };
  useEffect(() => {
    if (!busy) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [busy]);
  return {
    leaving: leaving !== null,
    guard,
    guardLink,
    stay: () => setLeaving(null),
    leave: () => {
      const go = leaving;
      setLeaving(null);
      go?.();
    },
  };
}

/** The question before leaving: save and finish (when the round can end early), leave, or go on. */
export function LeaveDialog({
  title,
  text,
  saveLabel,
  leaveLabel,
  stayLabel,
  onSave,
  onLeave,
  onStay,
}: {
  title: string;
  text: string;
  saveLabel?: string;
  leaveLabel: string;
  stayLabel: string;
  onSave?: () => void;
  onLeave: () => void;
  onStay: () => void;
}) {
  return (
    <Dialog
      title={title}
      icon="flag"
      tone="peach"
      onClose={onStay}
      actions={
        <>
          {onSave && saveLabel && (
            <button type="button" className="nb-btn nb-btn-ok" onClick={onSave}>
              <Icon name="check" size={22} colours={{ fill: "color.surface", line: "color.surface" }} /> {saveLabel}
            </button>
          )}
          <button type="button" className={`nb-btn ${onSave ? "nb-btn-soft" : "nb-btn-ok"}`} onClick={onLeave}>
            {leaveLabel}
          </button>
          <button type="button" className="nb-btn nb-btn-quiet" onClick={onStay}>
            {stayLabel}
          </button>
        </>
      }
    >
      <p className="nb-m0">{text}</p>
    </Dialog>
  );
}

type PageBox = {
  id: string;
  value: number;
  last: number;
  onGo: (n: number) => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
};

/** The stage bar. Each part is optional; a homework link shows only what keeps the child on its task. */
export function StageBar({
  back,
  page,
  menu,
  score,
  progress,
  homework = false,
  guardLink,
}: {
  /** Back one step: a link (`href`) or an action (`onClick`), with its spoken name. */
  back?: { label: string; href?: string; onClick?: () => void };
  page?: PageBox;
  /** This screen's menu (the card list, or the game's choices): sits after the page box. */
  menu?: React.ReactNode;
  score?: number;
  progress?: { value: number; label: string };
  homework?: boolean;
  /** Asks before a link leaves a round half done. */
  guardLink?: (href: string) => (e: React.MouseEvent) => void;
}) {
  const t = useT();
  // A teacher can leave the reward stickers and the report button out of their own bar (teacher settings).
  const teach = useTeachView();
  const me = active(useDevice());
  const backFace = (
    <>
      <Icon name="back" size={22} tone="lavender" />
      <span className="nb-cards-back-label" aria-hidden="true">
        {t("cards.backBtn")}
      </span>
    </>
  );
  return (
    <header className="nb-cards-bar">
      <nav className="nb-cards-nav" aria-label={t("cards.nav")}>
        {back?.href ? (
          <Link
            href={back.href}
            onClick={guardLink?.(back.href)}
            className="nb-cards-icon-btn nb-cards-back nb-tr-press"
            aria-label={back.label}
          >
            {backFace}
          </Link>
        ) : back ? (
          <button
            type="button"
            className="nb-cards-icon-btn nb-cards-back nb-tr-press"
            aria-label={back.label}
            onClick={back.onClick}
          >
            {backFace}
          </button>
        ) : null}
        {page && !homework && (
          <NumberNav
            id={page.id}
            label={t("lesson.navPage")}
            value={page.value}
            total={t("lesson.navOf", { total: page.last })}
            onGo={page.onGo}
            onPrev={page.onPrev}
            onNext={page.onNext}
            prevLabel={t("lesson.prev")}
            nextLabel={t("lesson.next")}
          />
        )}
        {menu}
        <div className="nb-cards-tools">
          {score !== undefined && (
            // Not a live region: the score would be read after every word. It is said once, at the end.
            <span className="nb-cards-score">
              <Icon name="star" size={18} />
              <span className="nb-cards-score-label">{t("cards.score")}</span>
              <span className="nb-sr-only">{t("a11y.sep")}</span>
              <b>
                <Num n={score} />
              </b>
            </span>
          )}
          {!homework && teach?.praise !== false && <PraiseBar />}
        </div>
        {!homework && teach?.report !== false && <ReportIssue className="nb-cards-icon-btn nb-cards-report" />}
        {!homework && (
          <Link
            href={t.href("/profile")}
            onClick={guardLink?.(t.href("/profile"))}
            className="nb-cards-me nb-tr-press"
            aria-label={me?.name ?? t("profile.chip")}
            title={me?.name ?? t("profile.chip")}
          >
            <Avatar profile={me} />
          </Link>
        )}
      </nav>
      {progress && <Meter value={progress.value} label={progress.label} />}
    </header>
  );
}

/** One figure of a round's end: an icon, the number and what it counts. The challenge's result uses the same. */
export function StatBox({
  icon,
  tone,
  value,
  label,
}: {
  icon: string;
  tone: string;
  value: React.ReactNode;
  label: string;
}) {
  return (
    <div className="nb-stat-box" style={pillVars(tone)}>
      <Icon name={icon} size={30} tone={tone === "yellow" ? undefined : tone} />
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

/**
 * A word game's end, in the challenge result's look (the same card, figures and buttons): what was won, the
 * figures, then what to do next. The game says its own line aloud when it ends.
 */
export function RoundEnd({
  icon,
  tone,
  title,
  stats,
  children,
  actions,
  headingRef,
}: {
  icon: string;
  tone: string;
  title: string;
  /** For a screen that takes the reader to its end: the title, which can then take focus. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  stats: { icon: string; tone: string; value: React.ReactNode; label: string }[];
  /** More under the figures: a best score, the words to read again. */
  children?: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <section className="nb-card nb-result nb-round-end nb-anim-pop" style={pillVars(tone)}>
      <Icon name={icon} size={44} tone={tone} />
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="nb-h2 nb-ok-title nb-center">
        {title}
      </h2>
      {stats.length > 0 && (
        <div className="nb-summary-grid">
          {stats.map((s) => (
            <StatBox key={s.label} {...s} />
          ))}
        </div>
      )}
      {children}
      <div className="nb-row nb-row-btns nb-center">{actions}</div>
    </section>
  );
}
