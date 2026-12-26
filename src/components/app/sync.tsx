"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  active,
  type DeviceState,
  type LocalProfile,
  linkedTo,
  localProfile,
  mergeRemote,
  progressKey,
} from "@/modules/progress/local";
import { readDevice, updateProfile, useDevice, writeDevice } from "@/modules/progress/store";
import { opening } from "@/components/app/opening";
import { createSentLog, sameAsAccount, sharedFor } from "@/components/app/sync-gate";

/**
 * How long after the first unsaved change the profile is saved. Later changes do not push it back, so a lesson's
 * reads go up together, at most once in this time, and leaving or hiding the page sends what is waiting at once.
 */
export const SAVE_AFTER_MS = 30_000;

/** How long one answer about the readers a teacher's account keeps serves every part of the sync. */
const READERS_FRESH_MS = 5 * 60_000;

type Snapshot = { studentId: string | null; profile: LocalProfile | null };

async function snapshot(): Promise<Snapshot | null> {
  const r = await fetch("/api/v1/me/progress", { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json()) as { studentId: string | null; profile: unknown };
  const parsed = d.profile ? localProfile.safeParse(d.profile) : null;
  return { studentId: d.studentId, profile: parsed?.success ? parsed.data : null };
}

/**
 * A teacher's or an admin's account keeps every reader of its devices (each found by its device id); a learner's
 * account keeps its one reader. Asked of the visit's shared answer, so it costs no request of its own.
 */
let keeps: Promise<boolean> | null = null;
const keepsReaders = () =>
  (keeps ??= opening<AccountLink>("me", "/api/v1/me").then((me) => me?.viewer?.staff === true));

type Kept = { studentId: string; profile: LocalProfile }[];

/**
 * The readers a teacher's or an admin's account keeps, each with the student that holds it there. The server builds
 * every reader's whole record for this answer, so the parts of the sync share one answer (see READERS_FRESH_MS).
 */
const keptReaders = sharedFor<Kept>(async () => {
  const r = await fetch("/api/v1/me/readers", { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const d = (await r.json()) as { readers: { studentId: string; profile: unknown }[] };
  return d.readers.flatMap((x) => {
    const parsed = localProfile.safeParse(x.profile);
    return parsed.success ? [{ studentId: x.studentId, profile: parsed.data }] : [];
  });
}, READERS_FRESH_MS);

/** Where a class student's record is read and saved, for the teacher reading with them on this device. */
const roomUrl = (r: NonNullable<LocalProfile["room"]>) =>
  `/api/v1/classrooms/${r.classroomId}/students/${r.studentId}/progress`;

async function classSnapshot(r: NonNullable<LocalProfile["room"]>): Promise<Snapshot | null> {
  const res = await fetch(roomUrl(r), { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json()) as { studentId: string; profile: unknown };
  const parsed = localProfile.safeParse(d.profile);
  return { studentId: d.studentId, profile: parsed.success ? parsed.data : null };
}

/**
 * This reader as its account holds it: a class student by their class, a teacher's reader by its device id, a
 * learner's as the account's own.
 */
async function remoteOf(p: LocalProfile, kept: boolean): Promise<Snapshot | null> {
  if (p.room) return classSnapshot(p.room);
  if (!kept) return snapshot();
  const all = await keptReaders();
  if (!all) return null;
  const mine = all.find((x) => x.profile.id === p.id || x.studentId === p.link?.studentId);
  return mine ? { studentId: mine.studentId, profile: mine.profile } : { studentId: null, profile: null };
}

/** What this visit last sent for each reader: the same profile is not sent twice. */
const sentLog = createSentLog();

async function upload(p: LocalProfile, kept?: boolean): Promise<string | null> {
  const url = p.room
    ? roomUrl(p.room)
    : (kept ?? (await keepsReaders()))
      ? "/api/v1/me/readers"
      : "/api/v1/me/progress";
  const already = sentLog.answered(p.id, url, p);
  if (already) return already;
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(p),
    keepalive: true,
  }).catch(() => null);
  if (!r?.ok) return null;
  const { studentId } = (await r.json()) as { studentId: string };
  sentLog.remember(p.id, url, p, studentId);
  return studentId;
}

/** Records on the profile that the account now holds what was sent. */
const markSaved = (id: string, sent: LocalProfile, studentId: string) =>
  updateProfile(id, (q) => ({ ...q, link: linkedTo(sent, studentId).link }));

/**
 * Brings the account's progress into a device profile and saves the result back: the first time a
 * learner keeps a profile in an account, and on each visit after that. False when signed out or when
 * the profile belongs to another account.
 */
export async function syncProfile(p: LocalProfile): Promise<boolean> {
  const kept = !p.room && (await keepsReaders());
  return syncWith(p, kept, await remoteOf(p, kept));
}

async function syncWith(p: LocalProfile, kept: boolean, remote: Snapshot | null): Promise<boolean> {
  if (!remote) return false;
  if (p.link && remote.studentId && p.link.studentId !== remote.studentId) return false;
  // A teacher's reader keeps the name given on the device; a learner's account keeps its own.
  const merged = remote.profile ? { ...mergeRemote(p, remote.profile), ...(kept ? { name: p.name } : {}) } : p;
  // A change made on this device while the account answered (settings, picture, colour) is kept.
  updateProfile(p.id, (q) =>
    q.prefsAt !== p.prefsAt
      ? { ...merged, settings: q.settings, avatar: q.avatar, colorTokenKey: q.colorTokenKey, prefsAt: q.prefsAt }
      : merged,
  );
  // The account already holds all of it (a teacher's readers are each synced once a visit, most of them unchanged):
  // nothing is sent, and the profile is marked saved as if it had been.
  if (remote.studentId && remote.profile && sameAsAccount(merged, remote.profile, progressKey)) {
    markSaved(p.id, merged, remote.studentId);
    return true;
  }
  const studentId = await upload(merged, kept);
  if (!studentId) return false;
  markSaved(p.id, merged, studentId);
  return true;
}

/**
 * Once a teacher or an admin signs in, every reader on this device is kept in the account, and the readers the
 * account keeps from their other devices come to this one. Each reader is sent once a visit; the active one then
 * keeps saving as it reads (see ProgressSync).
 */
const keptThisVisit = new Set<string>();
async function keepAllReaders(state: DeviceState): Promise<void> {
  const all = await keptReaders();
  if (!all) return;
  const here = new Set(state.profiles.map((p) => p.id));
  const linked = new Set(state.profiles.flatMap((p) => (p.link ? [p.link.studentId] : [])));
  const missing = all.filter((x) => !here.has(x.profile.id) && !linked.has(x.studentId));
  if (missing.length) {
    const latest = readDevice();
    writeDevice({
      ...latest,
      profiles: [...latest.profiles, ...missing.map((x) => linkedTo(x.profile, x.studentId))],
      activeId: latest.activeId ?? missing[0].profile.id,
    });
  }
  const mine = new Set(all.map((x) => x.studentId));
  for (const p of state.profiles) {
    // A class student saves to their class (see ProgressSync), never to the teacher's account.
    if (p.room || keptThisVisit.has(p.id) || (p.link && !mine.has(p.link.studentId))) continue;
    keptThisVisit.add(p.id);
    const held = all.find((x) => x.profile.id === p.id || x.studentId === p.link?.studentId);
    await syncWith(p, true, held ?? { studentId: null, profile: null });
  }
}

/** What the site knows of the person signed in, as far as linking a device profile goes. */
export type AccountLink = {
  viewer: { staff: boolean } | null;
  student: { claimedAt: string | null } | null;
} | null;

/**
 * True when a device profile joins the signed-in account by itself: a learner (not a teacher or an admin, whose
 * device may hold the children's profiles), a profile not yet kept in any account, and an account that has never
 * taken a device's progress (so two different readers are never merged without asking).
 */
export const autoLinkable = (me: AccountLink, p: LocalProfile | null): p is LocalProfile =>
  Boolean(me?.viewer && !me.viewer.staff && p && !p.link && !me.student?.claimedAt);

/** Profiles already sent to their account by themselves on this visit, so the profile page and the sync ask once. */
const autoSent = new Set<string>();
/** Profiles whose sending failed (offline, say): the profile page offers its button again. */
const autoFailed = new Set<string>();

/** True while a profile that may join its account by itself has not failed to: the page says it is being kept. */
export const autoPending = (me: AccountLink, p: LocalProfile | null) => autoLinkable(me, p) && !autoFailed.has(p.id);

/** Keeps the profile in the account by itself when it may (see `autoLinkable`); null when it may not, or already did. */
export function autoLink(me: AccountLink, p: LocalProfile | null): Promise<boolean> | null {
  if (!autoLinkable(me, p) || autoSent.has(p.id)) return null;
  autoSent.add(p.id);
  const id = p.id;
  return syncProfile(p).then((ok) => {
    if (!ok) autoFailed.add(id);
    return ok;
  });
}

/**
 * Makes a class student the reader on this teacher's device: their record comes from the class (a reader already
 * here for them is used again, and brought up to date by the sync). False when the class does not answer.
 */
export async function readWithStudent(room: NonNullable<LocalProfile["room"]>, kept = false): Promise<boolean> {
  const state = readDevice();
  // A class student read with before, or a reader kept in the teacher's account (who stays a reader of their own).
  const here =
    state.profiles.find((p) => p.room?.studentId === room.studentId) ??
    state.profiles.find((p) => !p.room && p.link?.studentId === room.studentId);
  if (here) {
    writeDevice({
      ...state,
      activeId: here.id,
      profiles: state.profiles.map((p) => (p.id === here.id && p.room ? { ...p, room } : p)),
    });
    return true;
  }
  // A reader kept in the teacher's account comes as the account holds it (its own id), a reader of their own.
  if (kept) {
    const find = (all: Kept | null) => all?.find((x) => x.studentId === room.studentId);
    // A reader added on the dashboard since the shared answer is asked for afresh.
    const mine = find(await keptReaders()) ?? find(await keptReaders(true));
    if (!mine) return false;
    const latest = readDevice();
    const p = linkedTo(mine.profile, room.studentId);
    writeDevice({ ...latest, profiles: [...latest.profiles.filter((x) => x.id !== p.id), p], activeId: p.id });
    return true;
  }
  const remote = await classSnapshot(room);
  if (!remote?.profile) return false;
  const p = { ...linkedTo({ ...remote.profile, id: crypto.randomUUID() }, room.studentId), room };
  const latest = readDevice();
  writeDevice({ ...latest, profiles: [...latest.profiles, p], activeId: p.id });
  return true;
}

/** A new device profile made from the account's progress, for a learner signing in on a new device. */
export async function bringToDevice(state: DeviceState): Promise<boolean> {
  const remote = await snapshot();
  if (!remote?.studentId || !remote.profile) return false;
  const p = linkedTo({ ...remote.profile, id: crypto.randomUUID() }, remote.studentId);
  writeDevice({ ...state, profiles: [...state.profiles, p], activeId: p.id });
  return true;
}

/**
 * Keeps a linked profile saved in its account while the learner reads: once on each visit (which also
 * brings in what a teacher graded), then at most once every SAVE_AFTER_MS while it changes, and at once when the
 * page is hidden or left. Renders nothing.
 */
export function ProgressSync() {
  const me = active(useDevice());
  // A learner who signs in has the reader on this device kept in the account by itself.
  const [account, setAccount] = useState<AccountLink>(null);
  useEffect(() => {
    void opening<AccountLink>("me", "/api/v1/me").then(setAccount);
  }, []);
  useEffect(() => {
    void autoLink(account, me);
  }, [account, me]);
  const device = useDevice();
  const staff = account?.viewer?.staff === true;
  useEffect(() => {
    if (staff) void keepAllReaders(device);
    // Once a visit for the readers already here; a reader added later is kept as it is made (its id is new).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff, device.profiles.length]);
  const key = me?.link ? progressKey(me) : null;
  const owner = useRef<{ profile: string; ok: boolean } | null>(null);
  // Bumped when the connection comes back, so a save that failed offline is sent again.
  const [back, setBack] = useState(0);
  useEffect(() => {
    const on = () => setBack((n) => n + 1);
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);

  // The change waiting to go up, so leaving the page (closing the tab, switching app on a phone) sends it at once
  // instead of losing it with the timer. Taken before sending, so it goes up only once.
  const pending = useRef<{ profile: LocalProfile; studentId: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    void upload(next.profile).then((id) => {
      if (id === next.studentId) markSaved(next.profile.id, next.profile, id);
    });
  }, []);
  useEffect(() => {
    // iOS Safari does not always fire pagehide, so the page going out of sight sends it too.
    const hidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    if (!me?.link || owner.current?.profile === me.id) return;
    owner.current = { profile: me.id, ok: false };
    void syncProfile(me).then((ok) => {
      if (owner.current?.profile === me.id) owner.current.ok = ok;
    });
  }, [me]);

  useEffect(() => {
    // Another reader's change still waiting (the teacher switched student) goes up now, before it can be replaced.
    if (pending.current && pending.current.profile.id !== me?.id) flush();
    if (!key || !me?.link || !owner.current || owner.current.profile !== me.id) return;
    if (!owner.current.ok) {
      // The visit's first sync failed (offline, say): try it again once the connection is back.
      if (back === 0) return;
      const mine = owner.current;
      void syncProfile(me).then((ok) => {
        mine.ok = ok;
      });
      return;
    }
    // The newest copy waits; the timer started by the first change since the last save is kept, not restarted.
    pending.current = { profile: me, studentId: me.link.studentId };
    timer.current ??= setTimeout(flush, SAVE_AFTER_MS);
    // Save when the progress changes, not when only the sync bookkeeping does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, back]);

  return null;
}
