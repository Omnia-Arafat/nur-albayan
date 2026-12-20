"use client";

import { useStaffReaderName } from "@/components/staff/reader-chip";
import { useToolUse } from "@/components/app/usage";
import { Certificates } from "@/components/app/certificates";
import { EffortLog } from "@/components/app/effort";
import { PersonalRecords } from "@/components/app/records";
import { MyLeaderboards } from "@/components/app/leaderboard";
import { useApp, useT } from "@/components/app/app-data";
import { useSkillLevel } from "@/components/app/skill-level";
import { useHideScores } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Meter, Tag, PageHead } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

export function Badges() {
  useToolUse("badges");
  const { catalog } = useApp();
  const t = useT();
  const me = active(useDevice());
  const of = useStaffReaderName();
  // The level is the furthest unit of the book finished (modules/progress/skill); points stay for the score.
  const { levels, current, next, left } = useSkillLevel(me);
  const earned = new Set(me?.badges ?? []);
  const got = catalog.badges.filter((b) => earned.has(b.key)).length;
  const hideScores = useHideScores();

  return (
    <main className="nb-page">
      <PageHead
        title={
          of ? t("badges.levelOf", { student: of, name: t(current.key) }) : t("badges.level", { name: t(current.key) })
        }
        intro={next ? t("level.toNext", { n: left, name: t(next.key) }) : t("level.top")}
        side={
          <span className="nb-level nb-level-big" aria-hidden="true">
            {t.num(current.position)}
          </span>
        }
      >
        <Meter
          value={next?.unit ? next.unit.done / next.unit.pages.length : 1}
          palette="lime"
          label={next?.unit ? t("level.meter", { unit: next.unit.title }) : t("level.top")}
        />
        <p className="nb-muted nb-m0">{t("level.how")}</p>
        <ol className="nb-levels">
          {levels.map((l) => {
            const state = l.key === current.key ? "here" : l.position < current.position ? "done" : "next";
            return (
              <li key={l.key} className={`nb-lv ${state}`} aria-current={state === "here" ? "step" : undefined}>
                <span className="nb-lv-no" aria-hidden="true">
                  {state === "done" ? <Icon name="check" size={20} tone="lime" /> : t.num(l.position)}
                </span>
                <b>{t(l.key)}</b>
                <span className="nb-muted">{l.unit ? t("level.by", { unit: l.unit.title }) : t("level.start")}</span>
                {state === "done" && <span className="nb-sr-only">{t("badges.levelDone")}</span>}
              </li>
            );
          })}
        </ol>
      </PageHead>
      {me && <PersonalRecords log={me.log} hideScores={hideScores} name={of} />}
      {me && <EffortLog me={me} />}
      {me && <Certificates me={me} />}
      <section className="nb-card nb-anim-rise">
        <div className="nb-spread">
          <h2 className="nb-h2">{t("badges.title")}</h2>
          <Tag palette="yellow">
            <Icon name="crown" size={18} tone="yellow" />{" "}
            {t("badges.count", { n: t.num(got), total: t.num(catalog.badges.length) })}
          </Tag>
        </div>
        <ul className="nb-grid nb-grid-140 nb-plain">
          {catalog.badges.map((b) => {
            const pal = b.fillTokenKey.split(".")[2];
            const on = earned.has(b.key);
            return (
              <li key={b.key} className={`nb-tile${on ? "" : " locked"}`} style={pillVars(pal)}>
                <span className="big">
                  <Icon name={b.iconKey} size={40} tone={on ? pal : "gray"} />
                </span>
                {/* The state comes first, so a screen reader says "earned: ..." or "not opened yet: ..." before the name. */}
                <b>
                  <span className="nb-sr-only">{t(on ? "badges.earned" : "badges.locked")}: </span>
                  {b.name}
                </b>
                <span className="nb-muted nb-small">{b.description}</span>
                <span className="nb-tile-state" aria-hidden="true">
                  <Icon name={on ? "check" : "lock"} size={18} tone={on ? "lime" : "gray"} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {!hideScores && <MyLeaderboards />}
    </main>
  );
}
