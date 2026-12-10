"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { Icon } from "@/components/book/icon";
import { tokenVar } from "@/components/book/word";
import { active, levelOf, streakOf, totalStars, xpOf } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { useApp, useT, xpRates } from "./app-data";
import { useStickyHeader } from "./sticky-header";
import { SkipLink } from "@/components/app/skip-link";

/** Sections in the header's tab strip: route, label key and icon. The profile is the avatar at the end. */
const TABS = [
  { path: "/cards", key: "nav.cards", icon: "grid-3" },
  { path: "/games", key: "nav.games", icon: "cards" },
  { path: "/review", key: "nav.review", icon: "review" },
  { path: "/mistakes", key: "nav.mistakes", icon: "box" },
  { path: "/album", key: "nav.album", icon: "album" },
  { path: "/badges", key: "nav.badges", icon: "crown" },
];

/**
 * The site header, one clean row: the book's name, the sections, then the learner's stars and days in one
 * chip, a button to the other language and the learner's avatar (with their level) that opens the profile.
 * On narrow screens the sections drop to a second row that scrolls sideways.
 */
export function Header() {
  const { locale, locales, catalog } = useApp();
  const t = useT();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const current = TABS.filter((x) => rest.startsWith(x.path)).at(-1);
  const strip = useRef<HTMLElement>(null);
  const bar = useStickyHeader<HTMLElement>();
  const device = useDevice();
  const me = active(device);
  const rules = catalog.scoring;
  const level = me && rules ? levelOf(catalog.levels, xpOf(me, rules, xpRates(catalog))).current : catalog.levels[0];
  const stars = me ? totalStars(me) : 0;
  const days = me ? streakOf(me) : 0;
  const others = locales.filter((l) => l.code !== locale.code);

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [current?.path]);

  return (
    <header className="nb-header nb-hd" role="banner" ref={bar}>
      <SkipLink />
      <Link href={t.href("/cards")} className="nb-hd-brand" aria-label={t("brand.name")}>
        <span className="nb-hd-logo">
          <Icon name="book" size={26} />
        </span>
        <span className="nb-hd-name">{t("brand.name")}</span>
      </Link>
      <nav className="nb-hd-nav" aria-label={t("nav.label")} ref={strip}>
        {TABS.map((x) => {
          const on = x === current;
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
      </nav>
      <div className="nb-hd-end">
        <Link
          href={t.href("/badges")}
          className="nb-hd-score nb-tr-press"
          aria-label={`${t.num(stars)} ${t("stats.stars")}, ${t.num(days)} ${t("stats.days")}`}
        >
          <span>
            <Icon name="star" size={18} />
            <b>{t.num(stars)}</b>
          </span>
          <span>
            <Icon name="candle" size={18} />
            <b>{t.num(days)}</b>
          </span>
        </Link>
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
          aria-label={t("profile.aria", { name: me?.name ?? t("profile.chip") })}
          title={me?.name ?? t("profile.chip")}
        >
          <Avatar profile={me} level={level?.position ?? 1} />
        </Link>
      </div>
    </header>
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
