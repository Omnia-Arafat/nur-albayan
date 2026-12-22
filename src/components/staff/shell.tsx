"use client";

import Link from "@/components/app/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Header } from "@/components/app/header";

/** Menu entries name message keys, so the server can pass them without translating. */
export type NavEntry = { group: string } | { path: string; label: string; icon: string };

/**
 * The teacher's and admin's areas: the site's one header (the dashboard is a tab of it, beside the book), then the
 * side menu (scrolls sideways on a phone) and the page.
 */
export function StaffShell({
  viewer,
  nav,
  children,
}: {
  viewer: { displayName: string; roleKey: string };
  nav: NavEntry[];
  children: React.ReactNode;
}) {
  const { locale } = useApp();
  const t = useT();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const links = nav.filter((n): n is Extract<NavEntry, { path: string }> => "path" in n);
  const current = links
    .filter((n) => rest === n.path || rest.startsWith(`${n.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    menu.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [current?.path]);

  return (
    <>
      <Header viewer={viewer} />
      {/* The menu stands outside <main>, so "skip to content" lands on the page itself and not on the menu. */}
      <div className="nb-page nb-staff-page">
        <div className="nb-dash">
          <nav className="nb-sidenav" aria-label={t("staff.menu")} ref={menu}>
            {nav.map((n, i) =>
              "group" in n ? (
                <span key={i} className="group">
                  {t(n.group)}
                </span>
              ) : (
                <Link
                  key={n.path}
                  href={t.href(n.path)}
                  aria-current={n === current ? "page" : undefined}
                  className="nb-tr-state"
                >
                  <Icon name={n.icon} size={24} tone={n === current ? undefined : "gray"} />
                  {t(n.label)}
                </Link>
              ),
            )}
          </nav>
          <main className="nb-col-main">{children}</main>
        </div>
      </div>
    </>
  );
}
