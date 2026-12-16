"use client";

import { useEffect, useState } from "react";

/**
 * The screen-sharing view: while a teacher shares their screen with a child or a parent (Zoom, a projector), the
 * parts meant for adults step aside: the book's guidance for teachers and parents, homework and note forms, the
 * teacher's private notes and PINs. Elements marked `nb-adult` hide (see book.css, :root[data-present]). The
 * choice lasts for the browser tab, on every page, until it is switched off.
 */
const KEY = "nur-albayan.present";
const EVENT = "nb-present";

const stored = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/** Puts the attribute on <html> as the choice says. */
const apply = (on: boolean) => {
  const root = document.documentElement;
  if (on) root.dataset.present = "";
  else delete root.dataset.present;
};

export function setPresent(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, "1");
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage refused (a private window): the view still switches for this page.
  }
  apply(on);
  window.dispatchEvent(new Event(EVENT));
}

/** Whether the screen-sharing view is on, kept in step across every switch on the page. */
export function usePresent(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => {
      const now = stored();
      apply(now);
      setOn(now);
    };
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [on, setPresent];
}
