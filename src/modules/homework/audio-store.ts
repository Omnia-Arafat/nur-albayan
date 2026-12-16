import "server-only";

import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { localSignIn } from "@/modules/auth/viewer";

import { AUDIO_TYPES, PAGE_MAX_BYTES } from "./shared";

/**
 * Where homework recordings are kept: a private Supabase Storage bucket reached with the service key (which never
 * leaves the server), or on the local database a folder beside it. With neither, recorded homework is not offered.
 * The browser sends a file straight to the bucket through a signed upload link the server makes, so the file never
 * passes through the site's own functions (and their 4.5 MB limit); it is heard through a short-lived signed link.
 */
const BUCKET = "homework-audio";
const LOCAL_DIR = path.join(process.cwd(), ".data", BUCKET);
/** How long a link to hear a recording works. */
const LISTEN_SECONDS = 10 * 60;

const remote = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url: url.replace(/\/$/, ""), key } : null;
};
type Remote = NonNullable<ReturnType<typeof remote>>;
const auth = (r: Remote) => ({ authorization: `Bearer ${r.key}`, apikey: r.key });

export const audioEnabled = () => Boolean(remote()) || localSignIn();

/** The file's place in the bucket: one folder per homework. */
export const audioPath = (homeworkId: string, recordingId: string, mime: string) =>
  `${homeworkId}/${recordingId}.${mime === "audio/mp4" ? "m4a" : mime === "audio/ogg" ? "ogg" : "webm"}`;

/** Only paths this module makes: a homework id, then a recording id and its extension. */
const safe = (p: string) => /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|m4a|ogg)$/.test(p);

/** The bucket is made the first time a recording is asked for, private, with the largest size and the formats kept. */
async function ensureBucket(r: Remote) {
  await fetch(`${r.url}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...auth(r), "content-type": "application/json" },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: false,
      file_size_limit: PAGE_MAX_BYTES,
      allowed_mime_types: [...AUDIO_TYPES],
    }),
  }).catch(() => null);
}

/**
 * A link the browser sends the file to with PUT, or null when none can be made. On the local database it is the
 * site's own route (`localUrl`), which writes the file beside the database.
 */
export async function uploadUrl(p: string, localUrl: string): Promise<string | null> {
  if (!safe(p)) return null;
  const r = remote();
  if (r) {
    const ask = () =>
      fetch(`${r.url}/storage/v1/object/upload/sign/${BUCKET}/${p}`, { method: "POST", headers: auth(r) });
    let res = await ask().catch(() => null);
    if (!res?.ok) {
      await ensureBucket(r);
      res = await ask().catch(() => null);
    }
    if (!res?.ok) return null;
    const { url } = (await res.json()) as { url?: string };
    return url ? `${r.url}/storage/v1${url}` : null;
  }
  return localSignIn() ? localUrl : null;
}

/** The file's size in bytes, or null if it is not there. */
export async function audioSize(p: string): Promise<number | null> {
  if (!safe(p)) return null;
  const r = remote();
  if (r) {
    const [dir, name] = p.split("/");
    const res = await fetch(`${r.url}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers: { ...auth(r), "content-type": "application/json" },
      body: JSON.stringify({ prefix: dir, search: name, limit: 1 }),
    }).catch(() => null);
    if (!res?.ok) return null;
    const list = (await res.json()) as { name: string; metadata?: { size?: number } }[];
    const found = list.find((f) => f.name === name);
    return found ? (found.metadata?.size ?? 0) : null;
  }
  if (!localSignIn()) return null;
  return stat(path.join(LOCAL_DIR, p))
    .then((s) => s.size)
    .catch(() => null);
}

/** A link to hear the file for a few minutes, or null. On the local database, the site's own route. */
export async function listenUrl(p: string, localUrl: string): Promise<string | null> {
  if (!safe(p)) return null;
  const r = remote();
  if (r) {
    const res = await fetch(`${r.url}/storage/v1/object/sign/${BUCKET}/${p}`, {
      method: "POST",
      headers: { ...auth(r), "content-type": "application/json" },
      body: JSON.stringify({ expiresIn: LISTEN_SECONDS }),
    }).catch(() => null);
    if (!res?.ok) return null;
    const { signedURL } = (await res.json()) as { signedURL?: string };
    return signedURL ? `${r.url}/storage/v1${signedURL}` : null;
  }
  return localSignIn() ? localUrl : null;
}

/** Deletes files; true when the store took the request (a file already gone counts as deleted). */
export async function removeAudio(paths: string[]): Promise<boolean> {
  const list = paths.filter(safe);
  if (!list.length) return true;
  const r = remote();
  if (r) {
    const res = await fetch(`${r.url}/storage/v1/object/${BUCKET}`, {
      method: "DELETE",
      headers: { ...auth(r), "content-type": "application/json" },
      body: JSON.stringify({ prefixes: list }),
    }).catch(() => null);
    return Boolean(res?.ok);
  }
  if (!localSignIn()) return false;
  await Promise.all(list.map((p) => rm(path.join(LOCAL_DIR, p), { force: true })));
  return true;
}

/** The local database only: keeps a sent file beside the database. */
export async function writeLocal(p: string, bytes: Uint8Array) {
  if (!safe(p) || !localSignIn()) return false;
  await mkdir(path.dirname(path.join(LOCAL_DIR, p)), { recursive: true });
  await writeFile(path.join(LOCAL_DIR, p), bytes);
  return true;
}

/** The local database only: a kept file's bytes. */
export async function readLocal(p: string): Promise<Uint8Array | null> {
  if (!safe(p) || !localSignIn()) return null;
  return readFile(path.join(LOCAL_DIR, p)).catch(() => null);
}
