"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { active, totalStars } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { useMe } from "./account";
import { useApp, useT } from "./app-data";
import { useStickyHeader } from "./sticky-header";
import { ReportDialog } from "@/components/app/report-issue";
import { Dropdown } from "@/components/book/controls";
import { useSkillLevel } from "@/components/app/skill-level";
import { ReaderChip } from "@/components/staff/reader-chip";
import { useHideScores } from "@/components/app/sound";
import { Num } from "@/components/book/parts";

/** The book's pages: the one tab of its own in the header. */
const CARDS = { path: "/cards", key: "nav.cards", icon: "grid-3" };
/** The learner's own sections, under one "Student" menu in the header (with their stars on its button). */
const STUDENT = [
  { path: "/games", key: "nav.games", icon: "cards" },
  { path: "/words", key: "nav.words", icon: "album" },
  { path: "/badges", key: "nav.badges", icon: "crown" },
];
const TABS = [CARDS, ...STUDENT];

/**
 * The site header, one clean row: the book's name; the book's pages and the "Student" menu (games, my words (the
 * mistake bank and the album), badges, with the learner's stars on its button); then the dashboard for staff, a "Help" menu (the
 * guide, reporting a problem, the language), the settings and the learner's avatar (with their level) that opens
 * the profile. On narrow screens the two sections drop to a second row.
 */
export function Header() {
  const { locale } = useApp();
  const t = useT();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const current = TABS.filter((x) => rest.startsWith(x.path)).at(-1);
  const strip = useRef<HTMLElement>(null);
  const bar = useStickyHeader<HTMLElement>();
  const device = useDevice();
  const me = active(device);
  const level = useSkillLevel(me).current;
  const stars = me ? totalStars(me) : 0;
  const hideScores = useHideScores();
  // A teacher or an admin has their dashboard one tap away from every screen.
  const staff = useMe().me?.viewer;
  const router = useRouter();
  const inStudent = STUDENT.includes(current as (typeof STUDENT)[number]);

  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [current?.path]);

  return (
    <header className="nb-header nb-hd" role="banner" ref={bar}>
      <Brand />
      <nav className="nb-hd-nav" aria-label={t("nav.label")} ref={strip}>
        <Link
          href={t.href(CARDS.path)}
          className="nb-hd-tab nb-tr-state nb-tr-press"
          aria-current={current === CARDS ? "page" : undefined}
        >
          <Icon name={CARDS.icon} size={22} tone={current === CARDS ? undefined : "gray"} />
          <span>{t(CARDS.key)}</span>
        </Link>
        {/* On a teacher's device the "Student" sections are the picked student's, named so; with none picked, none. */}
        {(!staff?.staff || me) && (
          <Dropdown
            label={staff?.staff && me ? t("nav.studentOf", { name: me.name }) : t("nav.studentMenu")}
            className={`nb-hd-menu${inStudent ? " on" : ""}`}
            trigger={
              <>
                <Icon name="profile" size={22} tone={inStudent ? undefined : "gray"} />
                <span>{staff?.staff && me ? me.name : t("nav.student")}</span>
                {!hideScores && (
                  <span className="nb-hd-stars">
                    <Icon name="star" size={16} />
                    <b aria-hidden="true">
                      <Num n={stars} />
                    </b>
                    <span className="nb-sr-only">{t("nav.starsN", { n: t.num(stars) })}</span>
                  </span>
                )}
              </>
            }
            groups={[
              {
                items: [
                  ...STUDENT.map((x) => ({
                    key: x.key,
                    label: t(x.key),
                    icon: <Icon name={x.icon} size={22} />,
                    hint: x.path === "/badges" && !hideScores ? t("nav.starsN", { n: t.num(stars) }) : undefined,
                    current: x === current,
                    onSelect: () => router.push(t.href(x.path)),
                  })),
                  // A teacher reaches the picked student's profile (name, letter, colour) here.
                  ...(staff?.staff && me
                    ? [
                        {
                          key: "profile",
                          label: t("nav.profileOf", { name: me.name }),
                          icon: <Icon name="profile" size={22} />,
                          current: rest.startsWith("/profile"),
                          onSelect: () => router.push(t.href("/profile")),
                        },
                      ]
                    : []),
                ],
              },
            ]}
          />
        )}
      </nav>
      <div className="nb-hd-end">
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
        <HelpMenu />
        {/* A reader's settings are in "My profile"; a teacher's are in their dashboard's menu. */}
        {!staff?.staff && (
          <Link
            href={t.href("/profile?part=settings")}
            className="nb-hd-lang nb-hd-help nb-tr-press"
            aria-label={t("nav.settings")}
            title={t("nav.settings")}
          >
            <Icon name="settings" size={20} />
          </Link>
        )}
        {/* A teacher's chip picks the student they read with; a reader's avatar opens their profile. */}
        {staff?.staff ? (
          <ReaderChip />
        ) : (
          <Link
            href={t.href("/profile")}
            className="nb-hd-me nb-tr-press"
            aria-label={t("profile.ariaLevel", {
              name: me?.name ?? t("profile.chip"),
              level: t(level.key),
            })}
            title={`${me?.name ?? t("profile.chip")} · ${t(level.key)}`}
          >
            <Avatar profile={me} level={level.position} />
          </Link>
        )}
      </div>
    </header>
  );
}

/** The book's name and logo, linking home; `tag` names the area under it (the teacher's or admin's dashboard). */
export function Brand({ tag, href = "/cards", className }: { tag?: string; href?: string; className?: string }) {
  const t = useT();
  return (
    <Link href={t.href(href)} className={`nb-hd-brand${className ? ` ${className}` : ""}`}>
      <span className="nb-hd-logo">
        <Icon name="book" size={26} />
      </span>
      <span className="nb-hd-brand-text">
        <span className="nb-hd-name">{t("brand.name")}</span>
        {tag && <span className="nb-hd-tag">{tag}</span>}
      </span>
    </Link>
  );
}

/** The "Help" menu: the guide, the team and review board (credits), reporting a problem and the other languages (the learner's and the staff's header). */
export function HelpMenu() {
  const { locale, locales, catalog } = useApp();
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const others = locales.filter((l) => l.code !== locale.code);
  const [reporting, setReporting] = useState(false);
  // The projector board fills the screen and has no bar; the administrator may switch reports off.
  const canReport = !/\/board(\/|$)/.test(path) && catalog.settings["issues.enabled"] !== false;
  return (
    <>
      <Dropdown
        label={t("nav.helpMenu")}
        className="nb-hd-menu nb-hd-menu-help"
        title={t("nav.help")}
        trigger={
          <>
            <Icon name="question" size={20} />
            <span className="nb-hd-menu-word">{t("nav.help")}</span>
          </>
        }
        groups={[
          {
            items: [
              {
                key: "guide",
                label: t("guide.open"),
                icon: <Icon name="question" size={22} />,
                current: rest.startsWith("/guide"),
                onSelect: () => router.push(t.href("/guide")),
              },
              {
                key: "credits",
                label: t("credits.title"),
                icon: <Icon name="book" size={22} />,
                current: rest.startsWith("/credits"),
                onSelect: () => router.push(t.href("/credits")),
              },
              ...(canReport
                ? [
                    {
                      key: "report",
                      label: t("report.button"),
                      icon: <Icon name="flag" size={22} />,
                      onSelect: () => setReporting(true),
                    },
                  ]
                : []),
              ...others.map((l) => ({
                key: `lang-${l.code}`,
                label: t("lang.switchTo", { name: l.name }),
                icon: (
                  <b lang={l.code} aria-hidden="true">
                    {l.code.toUpperCase()}
                  </b>
                ),
                onSelect: () => router.push(`/${l.code}${rest}`),
              })),
            ],
          },
        ]}
      />
      {reporting && <ReportDialog onClose={() => setReporting(false)} />}
    </>
  );
}

/** The learner's letter tile (or book icon) in their colour, with the level badge. */
export function Avatar({
  profile,
  level,
  big,
}: {
  profile: {
    avatar: { kind: string; value: string };
    colorTokenKey: string;
  } | null;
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
