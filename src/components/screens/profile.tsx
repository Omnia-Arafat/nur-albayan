"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AccountCard } from "@/components/app/account";
import { DeviceBackupCard } from "@/components/app/backup";
import { SaveBook } from "@/components/app/offline";
import { useApp, useT } from "@/components/app/app-data";
import { useCompanion } from "@/components/app/farida";
import { Avatar } from "@/components/app/header";
import { useSetting } from "@/components/app/sound";
import { addProfile } from "@/components/app/profiles";
import { Seg, Switch } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { pillVars, tokenVar } from "@/components/book/word";
import type { LocalProfile } from "@/modules/progress/local";
import { skillLevelOf, unitsOf } from "@/modules/progress/skill";
import { updateProfile, useDevice, writeDevice } from "@/modules/progress/store";
import { playCue, sounds } from "@/modules/sound/cues";
import { CHARACTERS, characterImage, COMPANION_SETTING } from "@/modules/characters";

/** Device settings a learner can switch; read by DeviceSettings. Defaults are on unless listed here. */
export const SETTINGS = [
  { key: "colours", label: "profile.colours", fallback: true },
  { key: "lessMotion", label: "profile.lessMotion", fallback: false },
] as const;

/** Volume steps offered on the profile (percent). */
const VOLUMES = [25, 50, 75, 100];

export function Profile() {
  const { catalog, lessons } = useApp();
  const t = useT();
  const device = useDevice();
  const me = device.profiles.find((p) => p.id === device.activeId) ?? device.profiles[0] ?? null;
  const [confirm, setConfirm] = useState(false);
  const levelNo = (p: LocalProfile) => skillLevelOf(unitsOf(lessons, p)).current.position;
  const letters = catalog.avatars.filter((a) => a.kind === "letter" && a.value);
  const pictures = catalog.avatars.filter(
    (a) => a.kind === "icon" && a.value && (!a.unlockBadgeKey || me?.badges.includes(a.unlockBadgeKey)),
  );
  // Every change here is the learner's choice: stamped, so the newer of this device and the account wins.
  const edit = (fn: (p: LocalProfile) => LocalProfile) =>
    me && updateProfile(me.id, (p) => ({ ...fn(p), prefsAt: new Date().toISOString() }));
  const set = (key: string, value: unknown) => edit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
  // A learner in an account names themselves only when no teacher does: the account's class teacher, if any
  // (undefined while it is asked). A profile kept on the device alone is always the learner's to name.
  const linked = Boolean(me?.link);
  const [classTeacher, setClassTeacher] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!linked) return;
    let live = true;
    fetch("/api/v1/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ student?: unknown; teacher?: string | null }>) : null))
      .then((d) => live && d?.student && setClassTeacher(d.teacher ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [linked]);
  const ownName = !linked || classTeacher === null;
  const friend = useCompanion();
  const soundOn = useSetting<boolean>("sound.enabled", true) !== false;
  // The speed challenge's countdown; off for a child who needs more time (a screen reader user, say).
  const speedOn = useSetting<boolean>("lesson.speedTimer", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));
  const themeMode = useSetting<"light" | "dark" | "system">("display.themeMode", "light");
  const fontScale = useSetting<"normal" | "large" | "xlarge">("display.fontScale", "normal");
  const numerals = useSetting<"locale" | "arab" | "latn">("display.numerals", "locale");
  const colourCues = useSetting<boolean>("display.colourCues", false) === true;
  const remove = () => {
    if (!me) return;
    const profiles = device.profiles.filter((p) => p.id !== me.id);
    writeDevice({ ...device, profiles, activeId: profiles[0]?.id ?? null });
    setConfirm(false);
  };

  return (
    <main className="nb-page">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("profile.who")}</h1>
        <p className="nb-muted nb-m0">{t("profile.local")}</p>
        <div className="nb-people">
          {device.profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              className="nb-person nb-tr-press"
              aria-pressed={p.id === me?.id}
              aria-label={t("profile.choose", { name: p.name })}
              onClick={() => writeDevice({ ...device, activeId: p.id })}
            >
              <Avatar profile={p} level={levelNo(p)} big />
              <b>{p.name}</b>
              <span className="nb-muted">{t("profile.levelN", { n: t.num(levelNo(p)) })}</span>
            </button>
          ))}
          <button
            type="button"
            className="nb-person nb-person-add nb-tr-press"
            onClick={() =>
              addProfile(
                device,
                catalog,
                t("profile.defaultName"),
                undefined,
                catalog.avatarColors[device.profiles.length % catalog.avatarColors.length],
              )
            }
          >
            <span className="nb-big-avatar nb-big-avatar-add" aria-hidden="true">
              <Icon name="profile" size={36} tone="lavender" />
            </span>
            <b>{t("profile.add")}</b>
            <span className="nb-muted">{t("profile.noAccount")}</span>
          </button>
        </div>
        <Link href={t.href("/placement")} className="nb-btn nb-btn-quiet nb-w-auto">
          <Icon name="flag" size={20} /> {t("placement.take")}
        </Link>
      </section>
      <div className="nb-cols">
        {me && (
          <section className="nb-card nb-col-main nb-anim-rise">
            <h2 className="nb-h2">{t("profile.edit", { name: me.name })}</h2>
            <label className="nb-field">
              <span className="nb-label">{t("profile.name")}</span>
              {/* A profile kept in an account takes the account's name (what the teacher and the leaderboard show). */}
              <input
                className="nb-input"
                value={me.name}
                maxLength={24}
                readOnly={!ownName}
                aria-describedby={!ownName ? "nb-name-from-account" : undefined}
                onChange={(e) => edit((p) => ({ ...p, name: e.target.value }))}
                onBlur={(e) => {
                  const name = e.target.value.trim() || t("profile.defaultName");
                  if (name !== e.target.value) edit((p) => ({ ...p, name }));
                  // In an account with no teacher, the account takes the new name too (it wins at the next sync).
                  if (me.link)
                    void fetch("/api/v1/me", {
                      method: "PATCH",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ name }),
                    }).catch(() => {});
                }}
              />
              {!ownName && (
                <span id="nb-name-from-account" className="nb-muted">
                  {t("profile.nameFromAccount")}
                </span>
              )}
            </label>
            <div className="nb-field" role="radiogroup" aria-label={t("profile.letter")}>
              <span className="nb-label">{t("profile.letter")}</span>
              <div className="nb-letters">
                {letters.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    lang="ar"
                    className="nb-pick-letter nb-tr-state"
                    aria-checked={me.avatar.kind === "letter" && me.avatar.value === a.value}
                    onClick={() => edit((p) => ({ ...p, avatar: { kind: "letter", value: a.value ?? "" } }))}
                  >
                    {a.value}
                  </button>
                ))}
                {pictures.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    className="nb-pick-letter nb-tr-state"
                    aria-label={`${t("profile.icons")} ${a.value}`}
                    aria-checked={me.avatar.kind === "icon" && me.avatar.value === a.value}
                    onClick={() => edit((p) => ({ ...p, avatar: { kind: "icon", value: a.value ?? "" } }))}
                  >
                    <Icon name={a.value ?? ""} size={28} />
                  </button>
                ))}
              </div>
            </div>
            <div className="nb-field" role="radiogroup" aria-label={t("profile.color")}>
              <span className="nb-label">{t("profile.color")}</span>
              <div className="nb-swatches">
                {catalog.avatarColors.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    className="nb-swatch nb-tr-state"
                    aria-label={t("profile.colorN", { n: t.num(i + 1) })}
                    aria-checked={me.colorTokenKey === c}
                    style={{ "--c": tokenVar(c) } as React.CSSProperties}
                    onClick={() => edit((p) => ({ ...p, colorTokenKey: c }))}
                  />
                ))}
              </div>
            </div>
            <div className="nb-field" role="radiogroup" aria-label={t("profile.companion")}>
              <span className="nb-label">{t("profile.companion")}</span>
              <span className="nb-muted nb-small">{t("profile.companionIntro")}</span>
              <div className="nb-friends">
                {CHARACTERS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    className="nb-friend nb-tr-state"
                    aria-checked={friend.key === c.key}
                    style={pillVars(c.palette)}
                    onClick={() => set(COMPANION_SETTING, c.key)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small local SVG */}
                    <img src={characterImage(c.key)} alt="" width={64} height={64} />
                    <span>{t(`companion.name.${c.key}`)}</span>
                  </button>
                ))}
              </div>
            </div>
            {confirm ? (
              <div className="nb-band nb-band-danger">
                <b>{t("profile.confirmRemove")}</b>
                <div className="nb-row nb-row-btns">
                  <button type="button" className="nb-btn nb-btn-again" onClick={remove}>
                    {t("profile.remove")}
                  </button>
                  <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setConfirm(false)}>
                    {t("profile.cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="nb-btn nb-btn-quiet nb-self-start" onClick={() => setConfirm(true)}>
                {t("profile.remove")}
              </button>
            )}
          </section>
        )}
        <aside className="nb-col-side">
          {me && (
            <section className="nb-card nb-anim-rise">
              <h2 className="nb-h2">{t("profile.settings")}</h2>
              {SETTINGS.map((s) => (
                <Switch
                  key={s.key}
                  label={t(s.label)}
                  checked={(me.settings[s.key] as boolean | undefined) ?? s.fallback}
                  onChange={(v) => edit((p) => ({ ...p, settings: { ...p.settings, [s.key]: v } }))}
                />
              ))}
              <Seg
                label={t("profile.theme")}
                wide
                value={themeMode}
                onChange={(v) => set("display.themeMode", v)}
                options={[
                  { value: "light", label: t("profile.themeLight") },
                  { value: "dark", label: t("profile.themeDark") },
                  { value: "system", label: t("profile.themeSystem") },
                ]}
              />
              <Seg
                label={t("setting.display.fontScale")}
                wide
                value={fontScale}
                onChange={(v) => set("display.fontScale", v)}
                options={(["normal", "large", "xlarge"] as const).map((v) => ({ value: v, label: t(`option.${v}`) }))}
              />
              <Seg
                label={t("setting.display.numerals")}
                wide
                value={numerals}
                onChange={(v) => set("display.numerals", v)}
                options={(["locale", "arab", "latn"] as const).map((v) => ({ value: v, label: t(`option.${v}`) }))}
              />
              <Switch
                label={t("profile.colourCues")}
                checked={colourCues}
                onChange={(v) => set("display.colourCues", v)}
              />
              <Switch label={t("profile.speedTimer")} checked={speedOn} onChange={(v) => set("lesson.speedTimer", v)} />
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
                  label={t("profile.volume")}
                  wide
                  value={String(volume)}
                  onChange={(v) => {
                    set("sound.volume", Number(v));
                    playCue(sounds, "correct", Number(v));
                  }}
                  options={VOLUMES.map((n) => ({ value: String(n), label: t.pct(n / 100) }))}
                />
              )}
            </section>
          )}
          <AccountCard />
          <SaveBook />
          <DeviceBackupCard />
        </aside>
      </div>
    </main>
  );
}
