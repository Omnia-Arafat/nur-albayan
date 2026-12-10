"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useT } from "@/components/app/app-data";

/**
 * The first stop for the keyboard: skips the header and its links to the page's content. Hidden until it has the
 * focus. Screens render their own <main>, so it focuses whichever is on the page.
 */
export function SkipLink() {
  const t = useT();
  const path = usePathname();
  // The link's target exists without script help too: each page's <main> takes the id once it is drawn.
  useEffect(() => {
    const main = document.querySelector("main");
    if (main && !main.id) main.id = "main";
  }, [path]);
  return (
    <a
      href="#main"
      className="nb-skip"
      onClick={(e) => {
        const main = document.querySelector<HTMLElement>("main");
        if (!main) return;
        e.preventDefault();
        if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
        main.focus();
      }}
    >
      {t("a11y.skip")}
    </a>
  );
}
