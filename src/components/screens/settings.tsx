"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";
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
  "display.colourCues",
  "lesson.speedTimer",
  "lesson.speedTimerSeconds",
  "games.breaksEnabled",
  "lesson.remediationDrillMode",
  "sound.enabled",
  "sound.volume",
] as const;

/** The learner's settings page: display and reading, the lesson and review, and sound, for the active reader. */
export function LearnerSettings() {
  const t = useT();
  const me = active(useDevice());
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const resetBtn = useRef<HTMLButtonElement>(null);
  // Focus goes back to "Back to the original settings" once its question closes (answered or cancelled).
  const wasAsking = useRef(false);
  useEffect(() => {
    if (wasAsking.current && !confirm) resetBtn.current?.focus();
    wasAsking.current = confirm;
  }, [confirm]);
  // Every change here is the learner's choice: stamped, so the newer of this device and the account wins.
  const edit = (fn: (p: LocalProfile) => LocalProfile) =>
    me && updateProfile(me.id, (p) => ({ ...fn(p), prefsAt: new Date().toISOString() }));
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
  const themeMode = useSetting<"light" | "dark" | "system">("display.themeMode", "light");
  const fontScale = useSetting<"normal" | "large" | "xlarge">("display.fontScale", "normal");
  const numerals = useSetting<"locale" | "arab" | "latn">("display.numerals", "locale");
  const colourCues = useSetting<boolean>("display.colourCues", false) === true;
  // The speed challenge's countdown; off for a child who needs more time (a screen reader user, say).
  const speedOn = useSetting<boolean>("lesson.speedTimer", true) !== false;
  const speedSeconds = Number(useSetting("lesson.speedTimerSeconds", 10));
  const breaksOn = useSetting<boolean>("games.breaksEnabled", true) !== false;
  const review = useSetting<"loop" | "single_pass" | "instant_repeat">("lesson.remediationDrillMode", "loop");
  const soundOn = useSetting<boolean>("sound.enabled", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));

  if (!me)
    return (
      <main className="nb-page">
        <section className="nb-card nb-anim-rise">
          <h1 className="nb-h1">{t("nav.settings")}</h1>
          <p className="nb-m0">{t("settings.noProfile")}</p>
          <Link href={t.href("/profile")} className="nb-btn nb-btn-ok nb-w-auto nb-self-start">
            <Icon name="profile" size={22} /> {t("nav.profile")}
          </Link>
        </section>
      </main>
    );

  const seconds = [...new Set([...SPEED_SECONDS, speedSeconds])].sort((a, b) => a - b);
  return (
    <main className="nb-page">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("settings.title", { name: me.name })}</h1>
        <p className="nb-muted nb-m0">{t("settings.intro")}</p>
      </section>
      <div className="nb-settings-grid">
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-display">
          <h2 className="nb-h2" id="nb-set-display">
            {t("settings.groupDisplay")}
          </h2>
          <Seg
            showLabel
            wide
            label={t("profile.theme")}
            value={themeMode}
            onChange={(v) => set("display.themeMode", v)}
            options={[
              { value: "light", label: t("profile.themeLight") },
              { value: "dark", label: t("profile.themeDark") },
              { value: "system", label: t("profile.themeSystem") },
            ]}
          />
          <Seg
            showLabel
            wide
            label={t("setting.display.fontScale")}
            value={fontScale}
            onChange={(v) => set("display.fontScale", v)}
            options={(["normal", "large", "xlarge"] as const).map((v) => ({ value: v, label: t(`option.${v}`) }))}
          />
          <Seg
            showLabel
            wide
            label={t("setting.display.numerals")}
            value={numerals}
            onChange={(v) => set("display.numerals", v)}
            options={(["locale", "arab", "latn"] as const).map((v) => ({ value: v, label: t(`option.${v}`) }))}
          />
          <Switch label={t("profile.colours")} checked={colours} onChange={(v) => set("colours", v)} />
          <Switch label={t("profile.colourCues")} checked={colourCues} onChange={(v) => set("display.colourCues", v)} />
          <Switch label={t("profile.lessMotion")} checked={lessMotion} onChange={(v) => set("lessMotion", v)} />
        </section>
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-lesson">
          <h2 className="nb-h2" id="nb-set-lesson">
            {t("settings.groupLesson")}
          </h2>
          <Switch label={t("profile.speedTimer")} checked={speedOn} onChange={(v) => set("lesson.speedTimer", v)} />
          {speedOn && (
            <Seg
              showLabel
              wide
              label={t("settings.speedSeconds")}
              value={String(speedSeconds)}
              onChange={(v) => set("lesson.speedTimerSeconds", Number(v))}
              options={seconds.map((n) => ({ value: String(n), label: t("settings.secondsN", { n: t.num(n) }) }))}
            />
          )}
          <Switch
            label={t("setting.games.breaksEnabled")}
            checked={breaksOn}
            onChange={(v) => set("games.breaksEnabled", v)}
          />
          <Seg
            showLabel
            wide
            label={t("setting.lesson.remediationDrillMode")}
            value={review}
            onChange={(v) => set("lesson.remediationDrillMode", v)}
            options={(["loop", "single_pass", "instant_repeat"] as const).map((v) => ({
              value: v,
              label: t(`option.${v}`),
            }))}
          />
        </section>
        <section className="nb-card nb-anim-rise" aria-labelledby="nb-set-sound">
          <h2 className="nb-h2" id="nb-set-sound">
            {t("settings.groupSound")}
          </h2>
          <Switch
            label={t("profile.sound")}
            checked={soundOn}
            onChange={(v) => {
              set("sound.enabled", v);
              if (v) playCue(sounds, "tap", volume);
            }}
          />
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
              options={[...new Set([...VOLUMES, volume])]
                .sort((a, b) => a - b)
                .map((n) => ({ value: String(n), label: t.pct(n / 100) }))}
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
            <b>{t("settings.resetConfirm", { name: me.name })}</b>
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
