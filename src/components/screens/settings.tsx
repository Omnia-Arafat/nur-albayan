"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import Link from "next/link";

import { useMe } from "@/components/app/account";
import { useApp, useT } from "@/components/app/app-data";
import { ensureProfile } from "@/components/app/profiles";
import { useLockedSettings, useSetting } from "@/components/app/sound";
import { Seg, Switch } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { active, type LocalProfile } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { playCue, sounds } from "@/modules/sound/cues";

/** Volume steps offered (percent). */
const VOLUMES = [25, 50, 80, 100];
/** Seconds offered for a speed card; a class or platform value outside these is added to the list. */
const SPEED_SECONDS = [10, 15, 20, 30];

/**
 * Every setting a learner may change for themselves on this device. "Back to the original settings" takes
 * these out of the profile, so the class's or the platform's values apply again. The reading companion is the
 * learner's own choice on the profile page and is kept.
 */
export const LEARNER_SETTINGS = [
  "colours",
  "lessMotion",
  "display.themeMode",
  "display.fontScale",
  "display.numerals",
  "display.spacing",
  "display.highContrast",
  "display.colourCues",
  "lesson.speedTimer",
  "lesson.speedTimerSeconds",
  "lesson.sessionLength",
  "games.breaksEnabled",
  "lesson.remediationDrillMode",
  "gamification.hideScores",
  "sound.enabled",
  "sound.volume",
] as const;

type Option = { value: string; label: string };

/** The learner's settings page: display and reading, the lesson and review, and sound, for the active reader. */
/** The reader's settings: inside "My profile", under its `top` (the page's title and its two parts). */
export function LearnerSettings({ top }: { top?: ReactNode } = {}) {
  const t = useT();
  const { catalog } = useApp();
  const device = useDevice();
  const me = active(device);
  const locked = useLockedSettings();
  const staff = useMe().me?.viewer?.staff === true;
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const resetBtn = useRef<HTMLButtonElement>(null);
  // Focus goes back to "Back to the original settings" once its question closes (answered or cancelled).
  const wasAsking = useRef(false);
  useEffect(() => {
    if (wasAsking.current && !confirm) resetBtn.current?.focus();
    wasAsking.current = confirm;
  }, [confirm]);
  // Every change here is the learner's choice: stamped, so the newer of this device and the account wins. A
  // visitor with no reader yet gets one on their first change (as cards and games do), so no step comes first.
  const edit = (fn: (p: LocalProfile) => LocalProfile) =>
    updateProfile((me ?? ensureProfile(device, catalog, t("profile.defaultName"))).id, (p) => ({
      ...fn(p),
      prefsAt: new Date().toISOString(),
    }));
  const set = (key: string, value: unknown) => {
    setDone(false);
    edit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
  };
  const reset = () => {
    edit((p) => ({
      ...p,
      settings: Object.fromEntries(
        Object.entries(p.settings).filter(([k]) => !(LEARNER_SETTINGS as readonly string[]).includes(k)),
      ),
    }));
    setConfirm(false);
    setDone(true);
  };

  const colours = me?.settings.colours !== false;
  const lessMotion = me?.settings.lessMotion === true;
  const themeMode = useSetting<string>("display.themeMode", "light");
  const fontScale = useSetting<string>("display.fontScale", "normal");
  const numerals = useSetting<string>("display.numerals", "locale");
  const spacing = useSetting<string>("display.spacing", "normal");
  const highContrast = useSetting<boolean>("display.highContrast", false) === true;
  const colourCues = useSetting<boolean>("display.colourCues", false) === true;
  // The speed challenge's countdown; off for a child who needs more time (a screen reader user, say).
  const speedOn = useSetting<boolean>("lesson.speedTimer", true) !== false;
  const speedSeconds = Number(useSetting("lesson.speedTimerSeconds", 10));
  const sessionLength = String(useSetting("lesson.sessionLength", "all"));
  const breaksOn = useSetting<boolean>("games.breaksEnabled", true) !== false;
  const review = useSetting<string>("lesson.remediationDrillMode", "loop");
  const hideScores = useSetting<boolean>("gamification.hideScores", false) === true;
  const soundOn = useSetting<boolean>("sound.enabled", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));

  /** A setting the teacher locked for the class: its value, said as set by the teacher, with no control. */
  const lockedRow = (label: string, value: string) => (
    <p className="nb-setting-locked nb-m0">
      <span className="nb-label">{label}</span>
      <span>
        <Icon name="lock" size={18} tone="gray" /> {value} · {t("settings.lockedByTeacher")}
      </span>
    </p>
  );
  const choice = (
    key: string,
    label: string,
    value: string,
    options: Option[],
    onChange = (v: string) => set(key, v),
  ) =>
    locked.includes(key) ? (
      lockedRow(label, options.find((o) => o.value === value)?.label ?? value)
    ) : (
      <Seg showLabel wide label={label} value={value} onChange={onChange} options={options} />
    );
  const toggle = (key: string, label: string, checked: boolean, onChange = (v: boolean) => set(key, v)) =>
    locked.includes(key) ? (
      lockedRow(label, t(checked ? "settings.on" : "settings.off"))
    ) : (
      <Switch label={label} checked={checked} onChange={onChange} />
    );
  const opts = (values: string[]) => values.map((v) => ({ value: v, label: t(`option.${v}`) }));

  const seconds = [...new Set([...SPEED_SECONDS, speedSeconds])].sort((a, b) => a - b);
  const volumes = [...new Set([...VOLUMES, volume])].sort((a, b) => a - b);
  return (
    <main className="nb-page">
      {top}
      <section className="nb-card nb-anim-rise">
        {top ? (
          <h2 className="nb-h2">{me ? t("settings.title", { name: me.name }) : t("nav.settings")}</h2>
        ) : (
          <h1 className="nb-h1">{me ? t("settings.title", { name: me.name }) : t("nav.settings")}</h1>
        )}
        <p className="nb-muted nb-m0">{t(me ? "settings.intro" : "settings.introDevice")}</p>
        {locked.length > 0 && <p className="nb-muted nb-m0">{t("settings.someLocked")}</p>}
        {staff && (
          <p className="nb-m0">
            {t("settings.forTeacher")} <Link href={t.href("/teacher/settings")}>{t("settings.teacherLink")}</Link>
          </p>
        )}
      </section>
      <div className="nb-settings-grid">
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-display">
          <h2 className="nb-h2" id="nb-set-display">
            {t("settings.groupDisplay")}
          </h2>
          {choice("display.themeMode", t("profile.theme"), themeMode === "dark" ? "dark" : "light", [
            { value: "light", label: t("profile.themeLight") },
            { value: "dark", label: t("profile.themeDark") },
          ])}
          {choice("display.fontScale", t("setting.display.fontScale"), fontScale, opts(["normal", "large", "xlarge"]))}
          {choice("display.spacing", t("setting.display.spacing"), spacing, opts(["normal", "wide"]))}
          {choice("display.numerals", t("setting.display.numerals"), numerals, opts(["locale", "arab", "latn"]))}
          {toggle("display.highContrast", t("setting.display.highContrast"), highContrast)}
          {toggle("colours", t("profile.colours"), colours)}
          {toggle("display.colourCues", t("profile.colourCues"), colourCues)}
          {toggle("lessMotion", t("profile.lessMotion"), lessMotion)}
        </section>
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-lesson">
          <h2 className="nb-h2" id="nb-set-lesson">
            {t("settings.groupLesson")}
          </h2>
          {choice("lesson.sessionLength", t("setting.lesson.sessionLength"), sessionLength, opts(["all", "10", "20"]))}
          {toggle("lesson.speedTimer", t("profile.speedTimer"), speedOn)}
          {speedOn &&
            choice(
              "lesson.speedTimerSeconds",
              t("settings.speedSeconds"),
              String(speedSeconds),
              seconds.map((n) => ({ value: String(n), label: t("settings.secondsN", { n: t.num(n) }) })),
              (v) => set("lesson.speedTimerSeconds", Number(v)),
            )}
          {toggle("games.breaksEnabled", t("setting.games.breaksEnabled"), breaksOn)}
          {choice(
            "lesson.remediationDrillMode",
            t("setting.lesson.remediationDrillMode"),
            review,
            opts(["loop", "single_pass", "instant_repeat"]),
          )}
          {toggle("gamification.hideScores", t("setting.gamification.hideScores"), hideScores)}
        </section>
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-sound">
          <h2 className="nb-h2" id="nb-set-sound">
            {t("settings.groupSound")}
          </h2>
          {toggle("sound.enabled", t("profile.sound"), soundOn, (v) => {
            set("sound.enabled", v);
            if (v) playCue(sounds, "tap", volume);
          })}
          {soundOn && (
            <Seg
              showLabel
              wide
              label={t("profile.volume")}
              value={String(volume)}
              onChange={(v) => {
                set("sound.volume", Number(v));
                playCue(sounds, "correct", Number(v));
              }}
              options={volumes.map((n) => ({ value: String(n), label: t.pct(n / 100) }))}
            />
          )}
        </section>
      </div>
      <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-reset">
        <h2 className="nb-h2" id="nb-set-reset">
          {t("settings.reset")}
        </h2>
        <p className="nb-muted nb-m0">{t("settings.resetIntro")}</p>
        {confirm ? (
          <div className="nb-band nb-band-danger">
            <b>{t("settings.resetConfirm", { name: me?.name ?? "" })}</b>
            <div className="nb-row nb-row-btns">
              <button type="button" className="nb-btn nb-btn-again" onClick={reset} autoFocus>
                {t("settings.reset")}
              </button>
              <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setConfirm(false)}>
                {t("profile.cancel")}
              </button>
            </div>
          </div>
        ) : (
          <button
            ref={resetBtn}
            type="button"
            className="nb-btn nb-btn-quiet nb-w-auto nb-self-start"
            onClick={() => {
              setDone(false);
              setConfirm(true);
            }}
          >
            <Icon name="undo" size={20} /> {t("settings.reset")}
          </button>
        )}
        <p className="nb-m0" role="status">
          {done ? t("settings.resetDone") : ""}
        </p>
      </section>
    </main>
  );
}
