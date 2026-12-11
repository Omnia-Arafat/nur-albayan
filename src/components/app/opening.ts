"use client";

/**
 * As a page opens, the header, the class timer, the teaching tools, the class's settings and the account sync
 * each want to know about the visitor. They share one request (GET /api/v1/me/boot) instead of sending one each,
 * so a page view takes one connection to the database, not four. A part asked for later than FRESH_MS after that
 * request (a part that mounts on another page), or one the request could not give, asks its own address as before.
 */
type Part = "me" | "classSettings" | "timer" | "teachTools";

const FRESH_MS = 5000;
let shared: { at: number; boot: Promise<Partial<Record<Part, unknown>> | null> } | null = null;

const own = <T>(url: string): Promise<T | null> =>
  fetch(url, { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);

/** One part of what the server says about the visitor as the page opens; null when it cannot be had. */
export function opening<T>(part: Part, url: string): Promise<T | null> {
  const now = Date.now();
  if (!shared) shared = { at: now, boot: own("/api/v1/me/boot") };
  else if (now - shared.at > FRESH_MS) return own<T>(url);
  return shared.boot.then((b) => (b && part in b ? (b[part] as T) : own<T>(url)));
}
