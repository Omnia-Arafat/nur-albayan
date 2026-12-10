"use client";

import { useEffect, useState } from "react";

/**
 * One polite live region for the whole app, in the page from its first paint: screen readers only announce
 * changes to a region they already know, so a region mounted together with its text is often never read.
 * Screens call announce() for what a sighted child sees happen (the computer's move, a turned card, the
 * word the wheel stopped on, a new card) and nothing else says aloud.
 */
let speak: ((message: string) => void) | null = null;

export function announce(message: string) {
  speak?.(message);
}

export function Announcer() {
  const [message, setMessage] = useState({ text: "", n: 0 });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Emptied first, so the same words twice in a row (two "your turn"s) are read twice.
    speak = (text) => {
      setMessage((m) => ({ text: "", n: m.n }));
      clearTimeout(timer);
      timer = setTimeout(() => setMessage((m) => ({ text, n: m.n + 1 })), 60);
    };
    return () => {
      speak = null;
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="nb-sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message.text}
    </div>
  );
}
