import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { localSignIn } from "@/modules/auth/viewer";

/**
 * Where screenshots are kept: a private Supabase Storage bucket (reached with the service key, which never leaves
 * the server), or on the local database a folder beside it. With neither, the form offers no screenshot.
 */
const BUCKET = "issue-reports";
const LOCAL_DIR = path.join(process.cwd(), ".data", BUCKET);

const remote = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url: url.replace(/\/$/, ""), key } : null;
};

export const screenshotsEnabled = () => Boolean(remote()) || localSignIn();

/** A real JPEG starts with FF D8 FF. */
export const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

async function ensureBucket(r: { url: string; key: string }) {
  await fetch(`${r.url}/storage/v1/bucket`, {
    method: "POST",
    headers: { authorization: `Bearer ${r.key}`, apikey: r.key, "content-type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  });
}

/** Saves a screenshot under `name` (a report id); false if it could not be kept. */
export async function saveImage(name: string, bytes: Uint8Array): Promise<boolean> {
  const r = remote();
  if (r) {
    const put = () =>
      fetch(`${r.url}/storage/v1/object/${BUCKET}/${name}.jpg`, {
        method: "POST",
        headers: { authorization: `Bearer ${r.key}`, apikey: r.key, "content-type": "image/jpeg" },
        body: Buffer.from(bytes),
      });
    let res = await put();
    // The bucket is made on the first screenshot ever sent.
    if (!res.ok) {
      await ensureBucket(r);
      res = await put();
    }
    return res.ok;
  }
  if (!localSignIn()) return false;
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, `${name}.jpg`), bytes);
  return true;
}

export async function readImage(name: string): Promise<Uint8Array | null> {
  if (!/^[0-9a-f-]{36}$/.test(name)) return null;
  const r = remote();
  if (r) {
    const res = await fetch(`${r.url}/storage/v1/object/${BUCKET}/${name}.jpg`, {
      headers: { authorization: `Bearer ${r.key}`, apikey: r.key },
    });
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  }
  if (!localSignIn()) return null;
  return readFile(path.join(LOCAL_DIR, `${name}.jpg`)).catch(() => null);
}
