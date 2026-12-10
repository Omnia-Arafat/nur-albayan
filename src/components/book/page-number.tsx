"use client";

import { useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

/** The printed page number, large enough to read out or copy into a message to parents. */
export function PageNumber({ page }: { page: number }) {
  const t = useT();
  return <span className="nb-pagenum">{t("lesson.pageTag", { page })}</span>;
}

/**
 * Shares a link to a book page with a ready line for parents ("today's page is 41"): the device's share
 * sheet where there is one, else the line and link are copied.
 */
export function ShareButton({ page }: { page: number }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const url = `${window.location.origin}${t.href(`/cards/${page}?view=page`)}`;
    const text = t("lesson.shareText", { page });
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 3000);
  };
  return (
    <button type="button" className="nb-btn nb-btn-soft nb-btn-share" onClick={share}>
      <Icon name="share" size={22} />
      <span role="status">
        {state === "copied" ? t("lesson.shareCopied") : state === "failed" ? t("lesson.shareFailed") : t("lesson.share")}
      </span>
    </button>
  );
}
