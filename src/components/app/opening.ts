"use client";

/**
 * As a page opens, the header, the class timer, the teaching tools, the class's settings and the account sync
 * each want to know about the visitor. They share one request (GET /api/v1/me/boot) instead of sending one each,
 * so a page view takes one connection to the database, not four. A part asked for later than FRESH_MS after that
 * request (a part that mounts on another page), or one the request could not give, asks its own address; parts
 * that ask the same address within FRESH_MS of each other share that one request too, so a screen with several
 * parts that want GET /me sends it once.
 */
type Part = "me" | "classSettings" | "timer" | "teachTools";

const FRESH_MS = 5000;
let shared: { at: number; boot: Promise<Partial<Record<Part, unknown>> | null> } | null = null;

/** The last request to each address: whether a fresh ask (again) started it, and whether it has answered. */
const recent = new Map<string, { at: number; fresh: boolean; done: boolean; reply: Promise<unknown> }>();

const own = <T>(url: string): Promise<T | null> =>
  fetch(url, { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);

const ask = <T>(url: string, fresh: boolean): Promise<T | null> => {
  const entry = { at: Date.now(), fresh, done: false, reply: own<T>(url) };
  entry.reply = entry.reply.finally(() => {
    entry.done = true;
  });
  recent.set(url, entry);
  return entry.reply as Promise<T | null>;
};

/** An address's answer, shared with any other part that asked it within FRESH_MS. */
const once = <T>(url: string): Promise<T | null> => {
  const last = recent.get(url);
  if (last && Date.now() - last.at <= FRESH_MS) return last.reply as Promise<T | null>;
  return ask<T>(url, false);
};

/** One part of what the server says about the visitor as the page opens; null when it cannot be had. */
export function opening<T>(part: Part, url: string): Promise<T | null> {
  const now = Date.now();
  if (!shared) shared = { at: now, boot: own("/api/v1/me/boot") };
  else if (now - shared.at > FRESH_MS) return once<T>(url);
  return shared.boot.then((b) => (b && part in b ? (b[part] as T) : once<T>(url)));
}

/**
 * Asks an address afresh, after something changed (a sign-in, a profile kept in an account). Parts that ask afresh
 * while that request is still out share it, and later opening() calls within FRESH_MS get its answer.
 */
export function again<T>(url: string): Promise<T | null> {
  const last = recent.get(url);
  if (last && last.fresh && !last.done) return last.reply as Promise<T | null>;
  return ask<T>(url, true);
}
