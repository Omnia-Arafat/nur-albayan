"use client";

import Link from "@/components/app/link";
import { useEffect, useEffectEvent, useRef } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { cheerFarida } from "@/components/app/farida";
import { useSkillLevel } from "@/components/app/skill-level";
import { useHideScores } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Meter, Ribbon, Ring, Tag } from "@/components/book/parts";
import { Pill, pillVars } from "@/components/book/word";
import { SessionRecap } from "@/components/app/records";
import { cheerKey, sessionCompare } from "@/modules/progress/records";
import type { Lesson } from "@/modules/content/service";
import { type CardRead, type LocalProfile, scriptOfMistake } from "@/modules/progress/local";
import type { SessionSummary } from "@/modules/scoring/engine";

import { StatBox } from "./stage";

export type ResultData = {
  summary: SessionSummary;
  missed: CardRead[];
  newBadges: string[];
  profile: LocalProfile;
  total: number;
  /** A short session of a page not yet covered: cards read so far, of all its cards. */
  pass?: { covered: number; total: number };
};

export function Result({
  lesson,
  data,
  next,
  onAgain,
  base = "/cards",
  homework = false,
  extra,
}: {
  lesson: Lesson;
  data: ResultData;
  next: number | null;
  onAgain: () => void;
  /** Where the next page opens. */
  base?: string;
  /** Ended from a homework link: it was recorded as done, and nothing links away from the page. */
  homework?: boolean;
  /** Shown under the result (a class student's session: its saving and the teacher's note). */
  extra?: React.ReactNode;
}) {
  const { catalog } = useApp();
  const t = useT();
  const { summary, missed, profile } = data;
  const max = Math.max(...(catalog.scoring?.stars ?? []).map((s) => s.stars), 3);
  // The skill level (the furthest unit finished). This page reached it if it was the unit's last page read.
  const { current, next: nextLevel, left } = useSkillLevel(profile);
  const reached =
    current.unit?.pages.includes(lesson.bookPage) === true &&
    profile.records[String(lesson.bookPage)]?.completedCount === 1;
  const badge = catalog.badges.find((b) => data.newBadges.includes(b.key));
  const hideScores = useHideScores();

  // The lesson is over: focus goes to the title (read first), then the result is said once, as one line.
  const title = useRef<HTMLHeadingElement>(null);
  const sayResult = useEffectEvent(() => {
    title.current?.focus();
    const said = t(hideScores ? "result.sayCalm" : "result.say", {
      stars: t("result.stars", { n: summary.stars }),
      points: t.num(summary.score),
      correct: t.num(summary.correct),
      total: t.num(data.total),
    });
    const pass = data.pass && t("result.pass", { covered: t.num(data.pass.covered), total: t.num(data.pass.total) });
    // The session summary's line (better than last time, a new best...), said with the result.
    const entry = profile.log.at(-1);
    const measure = hideScores ? "right" : "points";
    const c = entry && cheerKey(entry, sessionCompare(profile.log, entry, measure), measure);
    const cheer = c && t(c.key, { n: c.n ?? 0 });
    announce([said, reached && t("level.reached", { name: t(current.key) }), pass, cheer].filter(Boolean).join(" "));
  });
  useEffect(() => sayResult(), []);

  return (
    <main className="nb-page nb-narrow">
      <section className="nb-card nb-anim-rise nb-result">
        <div className="nb-row nb-center">
          {lesson.unitTag && <Ribbon colour="color.purple.deep">{lesson.unitTag}</Ribbon>}
          {lesson.lessonTag && <Ribbon colour="color.tag.lesson">{lesson.lessonTag}</Ribbon>}
        </div>
        <div className="nb-stars" role="img" aria-label={t("result.stars", { n: summary.stars })}>
          {Array.from({ length: max }, (_, k) => (
            <span
              key={k}
              className="nb-anim-pop nb-flex"
              style={{ animationDelay: `${100 + k * 150}ms` }}
              data-mid={k === Math.floor(max / 2) ? "" : undefined}
            >
              <Icon
                name="star"
                size={k === Math.floor(max / 2) ? 84 : 64}
                tone={k < summary.stars ? undefined : "gray"}
              />
            </span>
          ))}
        </div>
        <h1 ref={title} tabIndex={-1} className="nb-h1 nb-ok-title">
          {t(summary.stars >= 2 ? "result.title" : "result.titleLow", { page: lesson.bookPage })}
        </h1>
        <p className="nb-sub" lang="ar">
          {lesson.title} {lesson.subtitle ? `· ${lesson.subtitle}` : ""}
        </p>
        <div className="nb-summary-stats">
          <Ring value={summary.accuracy} size={140} label={t("result.accuracy")} text={t.pct(summary.accuracy)} />
          <div className="nb-summary-grid">
            {!hideScores && (
              <StatBox icon="star" tone="yellow" value={`+${t.num(summary.score)}`} label={t("result.points")} />
            )}
            <StatBox
              icon="check"
              tone="lime"
              value={`${t.num(summary.correct)} / ${t.num(data.total)}`}
              label={t("result.correct")}
            />
            <StatBox icon="level" tone="lavender" value={t.num(current.position)} label={t(current.key)} />
          </div>
        </div>
        {reached && (
          <p className="nb-band nb-center nb-anim-pop nb-m0" style={pillVars("yellow")}>
            <Icon name="level" size={28} tone="yellow" /> <b>{t("level.reached", { name: t(current.key) })}</b>
          </p>
        )}
        {data.pass && (
          <p className="nb-band nb-center nb-m0" style={pillVars("lavender")}>
            {t("result.pass", { covered: t.num(data.pass.covered), total: t.num(data.pass.total) })}
          </p>
        )}
        {nextLevel?.unit && (
          <div className="nb-meter-row">
            <span className="nb-level" aria-hidden="true">
              {t.num(current.position)}
            </span>
            <Meter
              value={nextLevel.unit.done / nextLevel.unit.pages.length}
              label={t("level.meter", { unit: nextLevel.unit.title })}
            />
            <span className="nb-muted">{t("level.toNext", { n: left, name: t(nextLevel.key) })}</span>
          </div>
        )}
      </section>

      <SessionRecap log={profile.log} hideScores={hideScores} />

      <section className="nb-card nb-anim-rise" style={{ animationDelay: "120ms" }}>
        <div className="nb-spread">
          <h2 className="nb-h2">{t("result.review")}</h2>
          {missed.length > 0 && (
            <Tag palette="salmon">
              <Icon name="box" size={18} tone="salmon" /> {t("result.addedToBank")}
            </Tag>
          )}
        </div>
        {missed.length ? (
          <div className="nb-grid" style={{ "--min": "150px" } as React.CSSProperties}>
            {missed.map((m) => (
              <Pill
                key={m.itemId}
                segments={m.segments}
                script={scriptOfMistake(m)}
                card={m.card}
                palette="pink"
                size={28}
              />
            ))}
          </div>
        ) : (
          <p className="nb-muted">{t("result.noMistakes")}</p>
        )}
      </section>

      {badge && (
        <section className="nb-band nb-anim-pop" style={pillVars(badge.fillTokenKey.split(".")[2])}>
          <div className="nb-row">
            <Icon name={badge.iconKey} size={44} tone={badge.fillTokenKey.split(".")[2]} />
            <div>
              <b className="nb-h3">{t("result.newBadge", { name: badge.name })}</b>
              <div className="nb-muted">{badge.description}</div>
            </div>
          </div>
        </section>
      )}

      {homework && <p className="nb-homework-done nb-m0">{t("homework.doneNote")}</p>}
      <div className="nb-row nb-row-btns nb-center">
        {next !== null && (
          <Link
            href={t.href(`${base}/${next}`)}
            className="nb-btn nb-btn-ok nb-anim-shine nb-cta"
            onClick={() => cheerFarida("next", { page: next })}
          >
            {t("result.next", { page: next })} <Icon name="forward" size={22} />
          </Link>
        )}
        {missed.length > 0 && !homework && (
          <Link href={t.href("/words")} className="nb-btn nb-btn-soft">
            <Icon name="box" size={24} /> {t("result.reviewWords")}
          </Link>
        )}
        <button type="button" className="nb-btn nb-btn-soft" onClick={onAgain}>
          <Icon name="review" size={24} /> {t("result.again")}
        </button>
        {!homework && lesson.sections.some((x) => x.items.some((i) => i.isDrillable)) && (
          <Link href={t.href(`/games?page=${lesson.bookPage}`)} className="nb-btn nb-btn-quiet">
            <Icon name="cards" size={24} /> {t("result.break")}
          </Link>
        )}
      </div>
      {extra}
    </main>
  );
}
