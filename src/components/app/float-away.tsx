"use client";

import { useEffect } from "react";

/**
 * On a phone the floating buttons (teaching tools, the class timer) step aside while the page scrolls down, so
 * they never sit over a word or a button the reader is moving to, and come back as soon as it scrolls up or
 * stops at its end. They stay in the page for screen readers and the keyboard all the while.
 */
export function FloatAway() {
  useEffect(() => {
    const root = document.documentElement;
    const phone = window.matchMedia("(max-width: 640px)");
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const end = y + window.innerHeight >= document.documentElement.scrollHeight - 4;
      // A tool in use (an open bar, a running timer) stays where it is.
      const busy = document.querySelector(".nb-teach[data-open], .nb-timer");
      if (phone.matches && !busy && !end && y > last + 4 && y > 80) root.dataset.floatAway = "";
      else if (y < last - 4 || end || !phone.matches) delete root.dataset.floatAway;
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      delete root.dataset.floatAway;
    };
  }, []);
  return null;
}
