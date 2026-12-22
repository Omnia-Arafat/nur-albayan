"use client";

import Link from "@/components/app/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { active, totalStars } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { initialOf } from "@/lib/initial";

import { lastStaff, rememberStaff, signOut, useMe } from "./account";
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
 * The site header, the same on every screen for everyone, the teacher's dashboard included: the book's name; the
 * book's pages, the dashboard (staff) and the "Student" menu (games, my words (the mistake bank and the album),
 * badges, with the learner's stars on its button); then a "Help" menu (the guide, reporting a problem, the language)
 * and, for a reader, the settings and their avatar (with their level) that opens the profile; for a teacher, the
 * chip that picks the student they read with and their account (signing out). On narrow screens the two sections
 * drop to a second row. In the dashboard the server says who is signed in (`viewer`), so the header is right at once.
 */
export function Header({ viewer }: { viewer?: { displayName: string; roleKey: string } } = {}) {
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
  const { me: account } = useMe();
  const asked = account?.viewer;
  // While the account is being asked (on every screen change), the teacher last seen is still the one signed in.
  const staff = viewer
    ? { name: viewer.displayName, roleKey: viewer.roleKey }
    : asked?.staff
      ? { name: asked.name, roleKey: asked.roleKey }
      : account === null
        ? lastStaff()
        : null;
  const staffName = staff?.name ?? null;
  const staffRole = staff?.roleKey ?? null;
  useEffect(() => {
    if (account !== null || viewer)
      rememberStaff(staffName && staffRole ? { name: staffName, roleKey: staffRole } : null);
  }, [account, viewer, staffName, staffRole]);
  // The dashboard is a tab of its own: the admin's area, or the teacher's.
  const dashboard = staff ? (staff.roleKey === "admin" ? "/admin" : "/teacher") : null;
  const inDashboard = /^\/(teacher|admin)(\/|$)/.test(rest);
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
          data-tour="cards-tab"
          aria-current={current === CARDS ? "page" : undefined}
        >
          <Icon name={CARDS.icon} size={22} tone={current === CARDS ? undefined : "gray"} />
          <span>{t(CARDS.key)}</span>
        </Link>
        {staff && dashboard && (
          <Link
            href={t.href(dashboard)}
            className="nb-hd-tab nb-tr-state nb-tr-press"
            data-tour="dashboard-tab"
            aria-current={inDashboard ? "page" : undefined}
          >
            <Icon name="tools" size={22} tone={inDashboard ? undefined : "gray"} />
            <span>{t(staff.roleKey === "admin" ? "staff.admin" : "staff.teacher")}</span>
          </Link>
        )}
        {/* On a teacher's device the "Student" sections are the picked student's, named so; with none picked, none. */}
        {(!staff || me) && (
          <Dropdown
            label={staff && me ? t("nav.studentOf", { name: me.name }) : t("nav.studentMenu")}
            className={`nb-hd-menu${inStudent ? " on" : ""}`}
            trigger={
              <>
                <Icon name="profile" size={22} tone={inStudent ? undefined : "gray"} />
                <span>{staff && me ? me.name : t("nav.student")}</span>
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
                    // For a teacher the menu bears the student's name: "Words", not "My words".
                    label: t(staff && x.key !== "nav.games" ? `${x.key}Staff` : x.key),
                    icon: <Icon name={x.icon} size={22} />,
                    hint: x.path === "/badges" && !hideScores ? t("nav.starsN", { n: t.num(stars) }) : undefined,
                    current: x === current,
                    onSelect: () => router.push(t.href(x.path)),
                  })),
                  // A teacher reaches the picked student's profile (name, letter, colour) here.
                  ...(staff && me
                    ? [
                        {
                          key: "profile",
                          label: t("nav.profileOf", { name: me.name }),
                          icon: <Icon name="profile" size={22} />,
                          current: rest.startsWith("/profile"),
                          onSelect: () => router.push(t.href("/profile")),
                        },
                        // The placement test, for the picked student, whenever the teacher wants it.
                        {
                          key: "placement",
                          label: t("placement.forName", { name: me.name }),
                          icon: <Icon name="flag" size={22} />,
                          current: rest.startsWith("/placement"),
                          onSelect: () => router.push(t.href("/placement")),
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
        <HelpMenu />
        {/* A reader's settings are in "My profile"; a teacher's are in their dashboard's menu. */}
        {!staff && (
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
        {staff ? (
          <>
            {/* Picking a student in the dashboard opens the book, where their next page waits. */}
            <ReaderChip onPicked={inDashboard ? () => router.push(t.href("/cards")) : undefined} />
            <AccountMenu name={staff.name} />
          </>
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

/** A teacher's or admin's account in the header: their initial and name, and signing out. */
function AccountMenu({ name }: { name: string }) {
  const t = useT();
  // A full load of the book after signing out: every part of the screen then starts as a visitor's.
  const leave = async () => {
    await signOut();
    window.location.assign(t.href("/cards"));
  };
  return (
    <Dropdown
      label={t("staff.account")}
      className="nb-hd-menu nb-hd-account"
      title={name}
      trigger={
        <>
          <span className="nb-avatar nb-staff-avatar" aria-hidden="true">
            <span className="nb-avatar-letter">{initialOf(name)}</span>
          </span>
          <span className="nb-hd-menu-word">{name}</span>
        </>
      }
      groups={[
        {
          items: [
            {
              key: "out",
              label: t("staff.signOut"),
              icon: <Icon name="back" size={22} />,
              onSelect: () => void leave(),
            },
          ],
        },
      ]}
    />
  );
}

/** The book's name and logo, linking home. */
export function Brand({ href = "/cards", className }: { href?: string; className?: string }) {
  const t = useT();
  return (
    <Link href={t.href(href)} className={`nb-hd-brand${className ? ` ${className}` : ""}`}>
      <span className="nb-hd-logo">
        <Icon name="book" size={26} />
      </span>
      <span className="nb-hd-brand-text">
        <span className="nb-hd-name">{t("brand.name")}</span>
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
