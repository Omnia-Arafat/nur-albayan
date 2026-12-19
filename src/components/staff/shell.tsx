"use client";

import { initialOf } from "@/lib/initial";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { useStickyHeader } from "@/components/app/sticky-header";
import { Icon } from "@/components/book/icon";
import { signOut } from "@/components/app/account";
import { Brand, HelpMenu } from "@/components/app/header";
import { ReaderChip } from "@/components/staff/reader-chip";

/** Menu entries name message keys, so the server can pass them without translating. */
export type NavEntry = { group: string } | { path: string; label: string; icon: string };

/** Header and side menu shared by the teacher and admin areas (scrolls sideways on a phone). */
export function StaffShell({
  title,
  viewer,
  nav,
  children,
}: {
  title: string;
  viewer: { displayName: string; roleLabel: string };
  nav: NavEntry[];
  children: React.ReactNode;
}) {
  const { locale } = useApp();
  const t = useT();
  const bar = useStickyHeader<HTMLElement>();
  const router = useRouter();
  const path = usePathname();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const links = nav.filter((n): n is Extract<NavEntry, { path: string }> => "path" in n);
  const current = links
    .filter((n) => rest === n.path || rest.startsWith(`${n.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    menu.current?.querySelector('[aria-current="page"]')?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [current?.path]);

  const leave = async () => {
    await signOut();
    router.push(t.href("/cards"));
    router.refresh();
  };

  return (
    <>
      <header className="nb-header nb-hd nb-staff-header" role="banner" ref={bar}>
        <Brand tag={t(title)} />
        <div className="nb-hd-end">
          {/* Reading with a student starts here too: picking one opens the book with them as the reader. */}
          <ReaderChip onPicked={() => router.push(t.href("/cards"))} />
          <HelpMenu />
          <span className="nb-profile nb-staff-who">
            <span className="nb-avatar nb-staff-avatar" aria-hidden="true">
              <span className="nb-avatar-letter">{initialOf(viewer.displayName)}</span>
            </span>
            <span className="nb-profile-text">
              <span className="nb-profile-name">{viewer.displayName}</span>
              <span className="nb-profile-sub">{viewer.roleLabel}</span>
            </span>
          </span>
          <button type="button" className="nb-btn nb-btn-quiet" onClick={leave}>
            {t("staff.signOut")}
          </button>
        </div>
      </header>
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
