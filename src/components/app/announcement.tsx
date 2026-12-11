"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

/** Where the browser keeps the announcement it hid and the one it has already said aloud. */
const HIDDEN = "nur-albayan.announcement.hidden";
const SAID = "nur-albayan.announcement.said";

const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: it comes back on the next visit, which is harmless.
  }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/**
 * The site's announcement (site.announcement), set by the administrator: a band above every page until the
 * visitor hides it. A screen reader hears it once per browser; a new text shows and is said again.
 */
export function SiteAnnouncement() {
  const { catalog } = useApp();
  const t = useT();
  const path = usePathname();
  const raw = catalog.settings["site.announcement"];
  const text = typeof raw === "string" ? raw.trim() : "";
  const hidden = useSyncExternalStore(
    subscribe,
    () => read(HIDDEN),
    () => "",
  );
  const show = Boolean(text) && hidden !== text && !/\/board(\/|$)/.test(path);
  useEffect(() => {
    if (!show || read(SAID) === text) return;
    announce(`${t("announcement.label")}: ${text}`);
    write(SAID, text);
  }, [show, text, t]);
  if (!show) return null;
  return (
    <aside className="nb-announcement nb-no-print" aria-label={t("announcement.label")}>
      <Icon name="flag" size={22} />
      {/* The administrator writes one text: marked with its own language, so it reads and is spoken right. */}
      <p className="nb-m0" {...(/[\u0600-\u06ff]/.test(text) ? { lang: "ar", dir: "rtl" } : {})}>
        {text}
      </p>
      <button
        type="button"
        className="nb-btn nb-btn-quiet nb-w-auto"
        onClick={() => {
          write(HIDDEN, text);
          // The band is gone: the page's content takes the focus, as the skip link gives it.
          const main = document.querySelector<HTMLElement>("main");
          if (main && !main.hasAttribute("tabindex")) main.tabIndex = -1;
          main?.focus();
        }}
      >
        {t("announcement.hide")}
      </button>
    </aside>
  );
}
