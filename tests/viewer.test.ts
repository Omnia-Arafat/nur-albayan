import { generateKeyPairSync, sign } from "node:crypto";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const jar = vi.hoisted(() => ({ list: [] as { name: string; value: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => jar.list,
    get: (name: string) => jar.list.find((c) => c.name === name),
    set: () => {},
  }),
}));

import type { Db } from "@/db/client";
import { getViewer } from "@/modules/auth/viewer";

const ID = "11111111-1111-4111-8111-111111111111";
const good = generateKeyPairSync("ec", { namedCurve: "P-256" });
const other = generateKeyPairSync("ec", { namedCurve: "P-256" });
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");

/** The cookie Supabase's session is kept in, its token signed with `key`. */
function session(key = good.privateKey, alg = "ES256") {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const head = `${b64({ alg, kid: "k1", typ: "JWT" })}.${b64({ sub: ID, exp, role: "authenticated" })}`;
  const token = `${head}.${sign("sha256", Buffer.from(head), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  const kept = { access_token: token, refresh_token: "r", expires_at: exp, expires_in: 3600, token_type: "bearer" };
  return [{ name: "sb-demo-auth-token", value: `base64-${b64({ ...kept, user: { id: ID } })}` }];
}

/** A database whose one profile is an active teacher; it counts how often it is asked. */
function fakeDb(status = "active") {
  let asked = 0;
  const rows = [{ id: ID, status, displayName: "T", roleKey: "teacher", key: "classrooms.manage" }];
  const db = { select: () => ({ from: () => ({ where: async () => (asked++, rows) }) }) } as unknown as Db;
  return { db, asked: () => asked };
}

const calls: string[] = [];
beforeEach(() => {
  calls.length = 0;
  vi.stubEnv("DATABASE_URL", "postgres://x");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubGlobal("fetch", async (url: string | URL) => {
    calls.push(String(url));
    return Response.json({ keys: [{ ...good.publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256" }] });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("a signed-in person is known from the session's signature, without asking Supabase who they are", async () => {
  jar.list = session();
  expect((await getViewer(fakeDb().db))?.profileId).toBe(ID);
  expect((await getViewer(fakeDb().db))?.profileId).toBe(ID);
  // The public key is fetched once and kept; the person is never looked up at Supabase.
  expect(calls.filter((u) => u.includes("jwks")).length).toBe(1);
  expect(calls.some((u) => u.endsWith("/user"))).toBe(false);
});

test("a session signed with another key is nobody", async () => {
  jar.list = session(other.privateKey);
  expect(await getViewer(fakeDb().db)).toBeNull();
});

test("a token that cannot be read is nobody, not an error", async () => {
  jar.list = session(good.privateKey, "XX999");
  expect(await getViewer(fakeDb().db)).toBeNull();
});

test("a disabled account is nobody, though its session is good", async () => {
  jar.list = session();
  expect(await getViewer(fakeDb("disabled").db)).toBeNull();
});

test("the proxy checks the session by its signature on the API and outside the admin's pages", async () => {
  const { proxy } = await import("@/proxy");
  const cookie = session()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  for (const path of ["/api/v1/me", "/%61pi/v1/me", "/api/v1/me/readers", "/ar/teacher", "/en/profile", "/ar/sign-in"]) {
    calls.length = 0;
    await proxy(new NextRequest(`https://site.test${path}`, { headers: { cookie, "user-agent": "x" } }));
    // No call to Supabase Auth for each API request (the public key is fetched once and kept).
    expect(calls.some((u) => u.endsWith("/user"))).toBe(false);
    expect(calls.filter((u) => !u.includes("jwks"))).toEqual([]);
  }
});

test("the proxy asks Supabase about the session on the admin's pages and API, however the path is written", async () => {
  const { proxy } = await import("@/proxy");
  const cookie = session()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  for (const path of ["/en/admin", "/ar/admin/users", "/api/v1/admin/usage", "/%61pi/v1/admin/usage"]) {
    calls.length = 0;
    await proxy(new NextRequest(`https://site.test${path}`, { headers: { cookie, "user-agent": "x" } }));
    expect(calls.some((u) => u.endsWith("/user"))).toBe(true);
  }
});

test("a visitor without a session asks neither Supabase nor the database", async () => {
  jar.list = [];
  const { db, asked } = fakeDb();
  expect(await getViewer(db)).toBeNull();
  expect(calls).toEqual([]);
  expect(asked()).toBe(0);
});
