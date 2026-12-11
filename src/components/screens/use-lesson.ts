"use client";

import { useEffect, useState } from "react";

import type { Lesson } from "@/modules/content/service";

/**
 * A lesson through the API (/api/v1/lessons/:page), for screens that pick the page on the device, and whether
 * that page could not be had (no such page, or the request failed), so a screen can say so instead of waiting.
 */
export function useLessonLoad(page: number | null, locale: string) {
  const [got, setGot] = useState<{ key: string; lesson: Lesson | null } | null>(null);
  const key = `${page}:${locale}`;
  useEffect(() => {
    if (page === null) return;
    let live = true;
    fetch(`/api/v1/lessons/${page}?locale=${locale}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then(
        (l: Lesson | null) => live && setGot({ key: `${page}:${locale}`, lesson: l?.bookPage === page ? l : null }),
      );
    return () => {
      live = false;
    };
  }, [page, locale]);
  const mine = got?.key === key ? got : null;
  return { lesson: mine?.lesson ?? null, failed: page !== null && mine !== null && mine.lesson === null };
}

export function useLesson(page: number | null, locale: string) {
  return useLessonLoad(page, locale).lesson;
}
