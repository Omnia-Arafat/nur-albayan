"use client";

import { useEffect, useSyncExternalStore } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

const subscribe = (l: () => void) => {
  window.addEventListener("nb-book-font", l);
  return () => window.removeEventListener("nb-book-font", l);
};

/** The book-font state the layout's boot script sets on <html>: "ready", "failed", or unset while loading. */
const useBookFont = () =>
  useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.bookFont ?? "",
    () => "",
  );

/**
 * Book and Qur'anic words are hidden until their font is ready, so a missing mark never shows as a broken
 * word. When the font cannot load, this says so in place of the words and offers to try again.
 */
export function BookFontNotice() {
  const t = useT();
  // Switching العربية/English changes <html lang dir> without reloading, and React drops the data-book-font
  // the boot script set, which hid every book word until a reload. Loaded fonts stay loaded, so the last
  // state the boot script reached is put back whenever it goes missing.
  useEffect(() => {
    const root = document.documentElement;
    let last = root.dataset.bookFont;
    const watch = new MutationObserver(() => {
      const now = root.dataset.bookFont;
      if (now) last = now;
      else if (last) {
        root.dataset.bookFont = last;
        window.dispatchEvent(new Event("nb-book-font"));
      }
    });
    watch.observe(root, { attributes: true, attributeFilter: ["data-book-font"] });
    return () => watch.disconnect();
  }, []);
  if (useBookFont() !== "failed") return null;
  return (
    <div className="nb-font-failed" role="alert">
      <Icon name="warning" size={22} tone="yellow" />
      <span>{t("font.failed")}</span>
      <button type="button" className="nb-btn nb-btn-soft" onClick={() => window.location.reload()}>
        {t("font.retry")}
      </button>
    </div>
  );
}
