"use client";

import { useEffect } from "react";

/**
 * Marks the page while it is scrolled down (data-scroll-down on <html>), so on a phone the floating teaching-tools
 * and class-timer buttons slide out of the way of what is being read, and come back on scrolling up or at the end.
 * Renders nothing.
 */
export function ScrollRoom() {
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      if (Math.abs(y - last) < 8 && !atEnd) return;
      if (y > last && y > 40 && !atEnd) root.dataset.scrollDown = "";
      else delete root.dataset.scrollDown;
      last = y;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      delete root.dataset.scrollDown;
    };
  }, []);
  return null;
}
