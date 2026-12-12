"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Dropdown } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Num } from "@/components/book/parts";
import { tokenVar } from "@/components/book/word";
import { active, totalStars } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { useMe } from "./account";
import { useApp, useT } from "./app-data";
import { ReportDialog } from "./report-issue";
import { useSkillLevel } from "./skill-level";
import { useHideScores } from "./sound";
import { useStickyHeader } from "./sticky-header";

/** Primary destinations shown directly in the top bar. */
const PRIMARY_TABS = [
  { path: "/cards", key: "nav.cards", icon: "grid-3" },
  { path: "/games", key: "nav.games", icon: "cards" },
];

/** Practice and achievement pages grouped under one "My progress" menu so the top bar stays calm. */
const PRACTICE_ITEMS = [
  { path: "/review", key: "nav.review", icon: "review" },
  { path: "/mistakes", key: "nav.mistakes", icon: "box" },
];
const ACHIEVEMENT_ITEMS = [
  { path: "/album", key: "nav.album", icon: "album" },
  { path: "/badges", key: "nav.badges", icon: "crown" },
];
const PROGRESS_ITEMS = [...PRACTICE_ITEMS, ...ACHIEVEMENT_ITEMS];

/**
 * The site header, one calm row: the book's name, three focused navigation entries (Cards, Games, and a
 * grouped "My progress" menu), then stars, a compact "More" utility menu (Settings, Guide, Report),
 * language switch, and the learner's avatar. On narrow screens the three nav entries fit cleanly on one row.
 */
export function Header() {
  const { catalog, locale, locales } = useApp();
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const primaryCurrent = PRIMARY_TABS.filter((x) => rest.startsWith(x.path)).at(-1);
  const progressCurrent = PROGRESS_ITEMS.filter((x) => rest.startsWith(x.path)).at(-1);
  const bar = useStickyHeader<HTMLElement>();
  const device = useDevice();
  const me = active(device);
  const level = useSkillLevel(me).current;
  const stars = me ? totalStars(me) : 0;
  const others = locales.filter((l) => l.code !== locale.code);
  const hideScores = useHideScores();
  // A teacher or an admin has their dashboard one tap away from every screen.
  const staff = useMe().me?.viewer;
  const [reportOpen, setReportOpen] = useState(false);
  const reportsEnabled = catalog.settings["issues.enabled"] !== false && !/\/board(\/|$)/.test(path);
  const moreCurrent = rest.startsWith("/settings") || rest.startsWith("/guide");

  return (
    <>
      <header className="nb-header nb-hd" role="banner" ref={bar}>
        <Link href={t.href("/cards")} className="nb-hd-brand" aria-label={t("brand.name")}>
          <span className="nb-hd-logo">
            <Icon name="book" size={26} />
          </span>
          <span className="nb-hd-name">{t("brand.name")}</span>
        </Link>
        <nav className="nb-hd-nav" aria-label={t("nav.label")}>
          {PRIMARY_TABS.map((x) => {
            const on = x === primaryCurrent;
            return (
              <Link
                key={x.key}
                href={t.href(x.path)}
                className="nb-hd-tab nb-tr-state nb-tr-press"
                aria-current={on ? "page" : undefined}
              >
                <Icon name={x.icon} size={22} tone={on ? undefined : "gray"} />
                <span>{t(x.key)}</span>
              </Link>
            );
          })}
          <Dropdown
            label={t("nav.progress")}
            className={`nb-hd-menu${progressCurrent ? " is-current" : ""}`}
            trigger={
              <span className="nb-hd-menu-face">
                <Icon name={progressCurrent?.icon ?? "crown"} size={22} tone={progressCurrent ? undefined : "gray"} />
                <span aria-hidden={progressCurrent ? undefined : "true"}>
                  {t(progressCurrent?.key ?? "nav.progress")}
                </span>
              </span>
            }
            groups={[
              {
                title: t("nav.groupPractice"),
                items: PRACTICE_ITEMS.map((x) => ({
                  key: x.key,
                  label: t(x.key),
                  icon: <Icon name={x.icon} size={22} />,
                  current: x === progressCurrent,
                  onSelect: () => router.push(t.href(x.path)),
                })),
              },
              {
                title: t("nav.groupAchievements"),
                items: ACHIEVEMENT_ITEMS.map((x) => ({
                  key: x.key,
                  label: t(x.key),
                  icon: <Icon name={x.icon} size={22} />,
                  current: x === progressCurrent,
                  onSelect: () => router.push(t.href(x.path)),
                })),
              },
            ]}
          />
        </nav>
        <div className="nb-hd-end">
          {!hideScores && (
            <Link
              href={t.href("/badges")}
              className="nb-hd-score nb-tr-press"
              aria-label={`${t.num(stars)} ${t("stats.stars")}`}
            >
              <span>
                <Icon name="star" size={18} />
                <b>
                  <Num n={stars} />
                </b>
              </span>
            </Link>
          )}
          {staff?.staff && (
            <Link
              href={t.href(staff.roleKey === "admin" ? "/admin" : "/teacher")}
              className="nb-hd-lang nb-hd-staff nb-tr-press"
              aria-label={t(staff.roleKey === "admin" ? "staff.admin" : "staff.teacher")}
              title={t(staff.roleKey === "admin" ? "staff.admin" : "staff.teacher")}
            >
              <Icon name="tools" size={20} />
              <span aria-hidden="true">{t(staff.roleKey === "admin" ? "staff.admin" : "staff.teacher")}</span>
            </Link>
          )}
          <Dropdown
            label={t("nav.more")}
            title={t("nav.more")}
            className={`nb-hd-more${moreCurrent ? " is-current" : ""}`}
            trigger={<Icon name="settings" size={20} />}
            groups={[
              {
                items: [
                  {
                    key: "settings",
                    label: t("nav.settings"),
                    icon: <Icon name="settings" size={20} />,
                    current: rest.startsWith("/settings"),
                    onSelect: () => router.push(t.href("/settings")),
                  },
                  {
                    key: "guide",
                    label: t("guide.open"),
                    icon: <Icon name="question" size={20} />,
                    current: rest.startsWith("/guide"),
                    onSelect: () => router.push(t.href("/guide")),
                  },
                  ...(reportsEnabled
                    ? [
                        {
                          key: "report",
                          label: t("report.button"),
                          icon: <Icon name="flag" size={20} />,
                          onSelect: () => setReportOpen(true),
                        },
                      ]
                    : []),
                ],
              },
            ]}
          />
          {others.map((l) => (
            <Link
              key={l.code}
              href={`/${l.code}${rest}`}
              className="nb-hd-lang nb-tr-press"
              lang={l.code}
              hrefLang={l.code}
              aria-label={t("lang.switchTo", { name: l.name })}
            >
              {l.code.toUpperCase() === "AR" ? l.name : l.code.toUpperCase()}
            </Link>
          ))}
          <Link
            href={t.href("/profile")}
            className="nb-hd-me nb-tr-press"
            aria-label={t("profile.ariaLevel", { name: me?.name ?? t("profile.chip"), level: t(level.key) })}
            title={`${me?.name ?? t("profile.chip")} · ${t(level.key)}`}
          >
            <Avatar profile={me} level={level.position} />
          </Link>
        </div>
      </header>
      {reportOpen && <ReportDialog onClose={() => setReportOpen(false)} />}
    </>
  );
}

/** The learner's letter tile (or book icon) in their colour, with the level badge. */
export function Avatar({
  profile,
  level,
  big,
}: {
  profile: { avatar: { kind: string; value: string }; colorTokenKey: string } | null;
  level?: number;
  big?: boolean;
}) {
  const t = useT();
  const colour = profile ? tokenVar(profile.colorTokenKey) : undefined;
  return (
    <span
      className={big ? "nb-big-avatar" : "nb-avatar"}
      style={colour ? ({ "--c": colour } as React.CSSProperties) : undefined}
      data-filled={profile ? "" : undefined}
    >
      {!profile ? (
        <Icon name="profile" size={big ? 40 : 26} tone="sky" />
      ) : profile.avatar.kind === "icon" ? (
        <Icon name={profile.avatar.value} size={big ? 40 : 24} />
      ) : (
        <span className="nb-avatar-letter">{profile.avatar.value}</span>
      )}
      {level !== undefined && (
        <span className="nb-avatar-level" aria-hidden="true">
          {t.num(level)}
        </span>
      )}
    </span>
  );
}
