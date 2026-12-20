import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getDb } from "@/db/client";
import { cachedPlatformSettings } from "@/modules/site/cached";

import { PATH_HEADER } from "./guest-gate-path";
import { safePath } from "./redirect";
import { getViewer } from "./viewer";

/** The parts of the site the administrator can close to visitors who are not signed in (settings guests.*). */
export type GuestSection = "games" | "lessons" | "other";

/**
 * Sends a visitor who is not signed in to the sign-in page when the administrator has closed this section to
 * visitors; does nothing while the section is open (the default) or for anyone signed in, staff or student.
 */
export async function guestGate(locale: string, section: GuestSection) {
  // The site's kept settings, not a database read on every page (an administrator's change clears them at once).
  const open = (await cachedPlatformSettings()).find((r) => r.key === `guests.${section}`)?.value;
  if (open !== false) return;
  if (await getViewer(await getDb())) return;
  const back = safePath((await headers()).get(PATH_HEADER));
  redirect(`/${locale}/sign-in${back ? `?next=${encodeURIComponent(back)}` : ""}`);
}

/** A layout that only puts the gate in front of its pages. */
export const gatedLayout = (section: GuestSection) =>
  async function GatedLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
    await guestGate((await params).locale, section);
    return children;
  };
