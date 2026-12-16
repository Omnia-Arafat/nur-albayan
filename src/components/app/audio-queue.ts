"use client";

/**
 * Recordings waiting to be sent, kept on the device (IndexedDB) until the server has them: a recording is not lost
 * when the connection drops or the browser closes, and is sent when the link is opened again. Each part of a
 * homework (the page, or one card) keeps only its latest recording; the parent's mark on a card waits with it.
 */
const DB = "nur-albayan-homework";
const STORE = "pending";

export type Pending = {
  key: string;
  token: string;
  /** The card's item id, or null for the whole page. */
  itemId: string | null;
  blob: Blob;
  mime: string;
  durationMs: number;
  mark?: "correct" | "wrong";
  at: number;
};

export const keyOf = (token: string, itemId: string | null) => `${token}|${itemId ?? "page"}`;

let opened: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opened ??= new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return opened;
}

/** Memory stands in where the device keeps nothing (a private window that refuses storage). */
const memory = new Map<string, Pending>();

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function put(p: Pending) {
  memory.set(p.key, p);
  await run("readwrite", (s) => s.put(p));
}
async function remove(key: string) {
  memory.delete(key);
  await run("readwrite", (s) => s.delete(key));
}

/** This homework's recordings not yet sent. */
export async function pendingOf(token: string): Promise<Pending[]> {
  const all = ((await run("readonly", (s) => s.getAll())) as Pending[] | null) ?? [];
  const byKey = new Map(all.map((p) => [p.key, p]));
  for (const p of memory.values()) byKey.set(p.key, p);
  return [...byKey.values()].filter((p) => p.token === token).sort((a, b) => a.at - b.at);
}

type Listener = () => void;
const listeners = new Set<Listener>();
const tell = () => listeners.forEach((l) => l());
/** Called whenever the waiting list changes or a recording reaches the server. */
export function onQueue(l: Listener) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

let busy = false;
let lastError: "size" | "closed" | "offline" | null = null;
export const queueError = () => lastError;
export const queueBusy = () => busy;

async function post(url: string, data: unknown, method = "POST") {
  return fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) }).catch(
    () => null,
  );
}

/** Sends one recording: a place for it, the file, the server's check, then the parent's mark. */
async function send(p: Pending): Promise<"done" | "retry" | "drop"> {
  const base = `/api/v1/homework/${p.token}/audio`;
  const made = await post(base, { itemId: p.itemId, mime: p.mime, bytes: p.blob.size });
  if (!made) return "retry";
  if (made.status === 413 || made.status === 415 || made.status === 409 || made.status === 410 || made.status === 404) {
    lastError = made.status === 413 ? "size" : "closed";
    return "drop";
  }
  if (!made.ok) return "retry";
  const { id, url } = (await made.json()) as { id: string; url: string };
  const sent = await fetch(url, {
    method: "PUT",
    headers: { "content-type": p.mime, "x-upsert": "false" },
    body: p.blob,
  }).catch(() => null);
  if (!sent?.ok) return "retry";
  const ok = await post(`${base}/${id}/confirm`, { durationMs: p.durationMs });
  if (!ok) return "retry";
  if (ok.status === 413) {
    lastError = "size";
    return "drop";
  }
  if (!ok.ok) return "retry";
  if (p.mark) {
    const marked = await post(`${base}/${id}`, { mark: p.mark }, "PATCH");
    if (!marked?.ok) return "retry";
  }
  return "done";
}

/**
 * Sends every waiting recording of this homework, one after another. A failure leaves it waiting, and it is tried
 * again a little later, when the connection comes back, or when the link is opened again.
 */
export async function flush(token: string) {
  if (busy) return;
  busy = true;
  tell();
  try {
    for (const p of await pendingOf(token)) {
      const r = await send(p);
      if (r === "retry") {
        lastError = "offline";
        setTimeout(() => void flush(token), 15_000);
        break;
      }
      // A newer recording of the same part may have replaced this one while it was being sent.
      const now = (await pendingOf(token)).find((x) => x.key === p.key);
      if (now && now.at === p.at) await remove(p.key);
      if (r === "done") lastError = null;
      tell();
    }
  } finally {
    busy = false;
    tell();
  }
}

/** Keeps a recording to send (replacing an earlier unsent one of the same part), and starts sending. */
export async function enqueue(p: Omit<Pending, "key" | "at">) {
  await put({ ...p, key: keyOf(p.token, p.itemId), at: Date.now() });
  tell();
  void flush(p.token);
}

if (typeof window !== "undefined")
  window.addEventListener("online", () => {
    const tokens = new Set([...memory.values()].map((p) => p.token));
    for (const t of tokens) void flush(t);
  });
