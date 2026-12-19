"use client";

import { Kpis, PageHead } from "@/components/book/parts";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { AccountCard, useMe } from "@/components/app/account";
import { SaveBook } from "@/components/app/offline";
import { studentPoints, useApp, useT } from "@/components/app/app-data";
import { useCompanion } from "@/components/app/farida";
import { Avatar } from "@/components/app/header";
import { addProfile } from "@/components/app/profiles";
import { Icon } from "@/components/book/icon";
import { pillVars, tokenVar } from "@/components/book/word";
import { active, streakOf, type LocalProfile } from "@/modules/progress/local";
import { skillLevelOf, unitsOf } from "@/modules/progress/skill";
import {
  updateProfile,
  useDevice,
  writeDevice,
} from "@/modules/progress/store";
import {
  CHARACTERS,
  characterImage,
  COMPANION_SETTING,
} from "@/modules/characters";
import { opening } from "@/components/app/opening";

/** The reader, their account and the book on this device: inside "My profile", under its `top`. */
export function Profile({ top }: { top?: ReactNode } = {}) {
  const { catalog, lessons } = useApp();
  const t = useT();
  const device = useDevice();
  const me = active(device);
  const [confirm, setConfirm] = useState(false);
  const levelNo = (p: LocalProfile) =>
    skillLevelOf(unitsOf(lessons, p)).current.position;
  const letters = catalog.avatars.filter((a) => a.kind === "letter" && a.value);
  const pictures = catalog.avatars.filter(
    (a) =>
      a.kind === "icon" &&
      a.value &&
      (!a.unlockBadgeKey || me?.badges.includes(a.unlockBadgeKey)),
  );
  // Every change here is the learner's choice: stamped, so the newer of this device and the account wins.
  const edit = (fn: (p: LocalProfile) => LocalProfile) =>
    me &&
    updateProfile(me.id, (p) => ({
      ...fn(p),
      prefsAt: new Date().toISOString(),
    }));
  const set = (key: string, value: unknown) =>
    edit((p) => ({ ...p, settings: { ...p.settings, [key]: value } }));
  // A learner in an account names themselves only when no teacher does: the account's class teacher, if any
  // (undefined while it is asked). A profile kept on the device alone is always the learner's to name.
  const linked = Boolean(me?.link);
  const [classTeacher, setClassTeacher] = useState<string | null | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!linked) return;
    let live = true;
    void opening<{ student?: unknown; teacher?: string | null }>(
      "me",
      "/api/v1/me",
    ).then((d) => live && d?.student && setClassTeacher(d.teacher ?? null));
    return () => {
      live = false;
    };
  }, [linked]);
  const ownName = !linked || classTeacher === null;
  // Signed in: the page says the readers are kept in the account instead of "saved on this device". A teacher's or
  // an admin's account keeps every reader of the device; a learner's keeps its own.
  const { me: account } = useMe();
  const keepsAll = account?.viewer?.staff === true;
  const inAccount = Boolean(
    account?.viewer && me?.link && account.student?.id === me.link.studentId,
  );
  const friend = useCompanion();
  const remove = () => {
    if (!me) return;
    const profiles = device.profiles.filter((p) => p.id !== me.id);
    writeDevice({ ...device, profiles, activeId: profiles[0]?.id ?? null });
    setConfirm(false);
  };

  return (
    <main className="nb-page">
      {top}
      {me && <ReaderCard me={me} level={levelNo(me)} />}
      {/* A teacher switches the student in the header's chip, and adds students to a class, not here. */}
      {!keepsAll && (
        <PageHead
          level={top ? 2 : 1}
          title={t("profile.who")}
          intro={
            keepsAll
              ? t("profile.keptAll")
              : inAccount && me
                ? t("profile.inAccount", { name: me.name })
                : t("profile.local")
          }
        >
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
                <span className="nb-muted">
                  {t("profile.levelN", { n: t.num(levelNo(p)) })}
                </span>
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
                  catalog.avatarColors[
                    device.profiles.length % catalog.avatarColors.length
                  ],
                )
              }
            >
              <span
                className="nb-big-avatar nb-big-avatar-add"
                aria-hidden="true"
              >
                <Icon name="profile" size={36} tone="lavender" />
              </span>
              <b>{t("profile.add")}</b>
              <span className="nb-muted">
                {t(keepsAll ? "profile.addKept" : "profile.noAccount")}
              </span>
            </button>
          </div>
          <Link
            href={t.href("/placement")}
            className="nb-btn nb-btn-quiet nb-w-auto"
          >
            <Icon name="flag" size={20} /> {t("placement.take")}
          </Link>
        </PageHead>
      )}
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
                  const name =
                    e.target.value.trim() || t("profile.defaultName");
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
            <div
              className="nb-field"
              role="radiogroup"
              aria-label={t("profile.letter")}
            >
              <span className="nb-label">{t("profile.letter")}</span>
              <div className="nb-letters">
                {letters.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    lang="ar"
                    className="nb-pick-letter nb-tr-state"
                    aria-checked={
                      me.avatar.kind === "letter" && me.avatar.value === a.value
                    }
                    onClick={() =>
                      edit((p) => ({
                        ...p,
                        avatar: { kind: "letter", value: a.value ?? "" },
                      }))
                    }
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
                    aria-label={
                      t.has(`avatar.icon.${a.value}`)
                        ? t(`avatar.icon.${a.value}`)
                        : (a.value ?? "")
                    }
                    aria-checked={
                      me.avatar.kind === "icon" && me.avatar.value === a.value
                    }
                    onClick={() =>
                      edit((p) => ({
                        ...p,
                        avatar: { kind: "icon", value: a.value ?? "" },
                      }))
                    }
                  >
                    <Icon name={a.value ?? ""} size={28} />
                  </button>
                ))}
              </div>
            </div>
            <div
              className="nb-field"
              role="radiogroup"
              aria-label={t("profile.color")}
            >
              <span className="nb-label">{t("profile.color")}</span>
              <div className="nb-swatches">
                {catalog.avatarColors.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    className="nb-swatch nb-tr-state"
                    aria-label={
                      t.has(`avatar.color.${c}`)
                        ? t(`avatar.color.${c}`)
                        : t("profile.colorN", { n: t.num(i + 1) })
                    }
                    aria-checked={me.colorTokenKey === c}
                    style={{ "--c": tokenVar(c) } as React.CSSProperties}
                    onClick={() => edit((p) => ({ ...p, colorTokenKey: c }))}
                  />
                ))}
              </div>
            </div>
            <div
              className="nb-field"
              role="radiogroup"
              aria-label={t("profile.companion")}
            >
              <span className="nb-label">{t("profile.companion")}</span>
              <span className="nb-muted nb-small">
                {t("profile.companionIntro")}
              </span>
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
                    <img
                      src={characterImage(c.key)}
                      alt=""
                      width={64}
                      height={64}
                    />
                    <span>{t(`companion.name.${c.key}`)}</span>
                  </button>
                ))}
              </div>
            </div>
            {confirm ? (
              <div className="nb-band nb-band-danger">
                <b>{t("profile.confirmRemove")}</b>
                <div className="nb-row nb-row-btns">
                  <button
                    type="button"
                    className="nb-btn nb-btn-again"
                    onClick={remove}
                  >
                    {t("profile.remove")}
                  </button>
                  <button
                    type="button"
                    className="nb-btn nb-btn-quiet"
                    onClick={() => setConfirm(false)}
                  >
                    {t("profile.cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="nb-btn nb-btn-quiet nb-self-start"
                onClick={() => setConfirm(true)}
              >
                {t("profile.remove")}
              </button>
            )}
          </section>
        )}
        <aside className="nb-col-side" aria-label={t("profile.side")}>
          <AccountCard />
          <SaveBook />
        </aside>
      </div>
    </main>
  );
}

/** Who is reading now, at the top of the profile: their avatar, name and level, and what they have done so far. */
function ReaderCard({ me, level }: { me: LocalProfile; level: number }) {
  const t = useT();
  const { catalog } = useApp();
  const records = Object.values(me.records);
  const pages = records.filter((r) => r.completedCount > 0).length;
  const stars = records.reduce((n, r) => n + r.stars, 0);
  const words = Object.keys(me.album).length;
  const points = studentPoints(catalog, records, me.gamePoints);
  const streak = streakOf(me);
  return (
    <section
      className="nb-card nb-reader-card nb-anim-rise"
      aria-labelledby="nb-reader-now"
    >
      <div className="nb-reader-head">
        <Avatar profile={me} level={level} big />
        <div>
          <span className="nb-muted nb-small">{t("profile.readingNow")}</span>
          <h2 id="nb-reader-now" className="nb-h2 nb-m0">
            {me.name}
          </h2>
          <span className="nb-muted">
            {t("profile.levelN", { n: t.num(level) })}
            {streak > 0 && ` · ${t("profile.streak", { n: t.num(streak) })}`}
          </span>
        </div>
      </div>
      <Kpis
        layout="four"
        items={[
          {
            icon: "book",
            pal: "lavender",
            value: t.num(pages),
            label: t("profile.statPages"),
          },
          {
            icon: "star",
            pal: "yellow",
            value: t.num(stars),
            label: t("profile.statStars"),
          },
          {
            icon: "album",
            pal: "sky",
            value: t.num(words),
            label: t("profile.statWords"),
          },
          {
            icon: "trophy",
            pal: "lime",
            value: t.num(points),
            label: t("profile.statPoints"),
          },
        ]}
      />
    </section>
  );
}
