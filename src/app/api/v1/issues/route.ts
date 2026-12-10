import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { screenshotsEnabled } from "@/modules/issues/images";
import { createIssue, senderKey } from "@/modules/issues/service";
import { issueInput, REPORTS_PER_HOUR } from "@/modules/issues/shared";
import type { Db } from "@/db/client";
import { platformSetting } from "@/modules/settings/service";

/** The administrator's choices for reports: on or off, how many an hour, and whether screenshots are taken. */
async function policy(db: Db) {
  const [enabled, perHour, shots] = await Promise.all([
    platformSetting(db, "issues.enabled"),
    platformSetting(db, "issues.perHour"),
    platformSetting(db, "issues.screenshots"),
  ]);
  const n = Number(perHour);
  return {
    enabled: enabled !== false,
    perHour: Number.isInteger(n) && n >= 1 ? n : REPORTS_PER_HOUR,
    // A screenshot also needs somewhere to keep it.
    screenshots: shots !== false && screenshotsEnabled(),
  };
}

/** What the report form may offer here. */
export async function GET() {
  const p = await policy(await getDb());
  return privateJson({ enabled: p.enabled, screenshots: p.enabled && p.screenshots });
}

/** "Report a problem": anyone may send one, a few an hour from one sender, while the administrator keeps it on. */
export async function POST(req: Request) {
  const b = await body(req, issueInput);
  if (b.error) return b.error;
  // A bot that filled the hidden field is thanked and forgotten.
  if (b.data.website) return privateJson({ number: 0 }, 201);
  const db = await getDb();
  const p = await policy(db);
  if (!p.enabled) return problem(403, "Reports are switched off");
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim();
  const viewer = await getViewer(db).catch(() => null);
  const out = await createIssue(
    db,
    { ...b.data, image: p.screenshots ? b.data.image : undefined },
    viewer,
    senderKey(ip, req.headers.get("user-agent") ?? ""),
    p.perHour,
  );
  if (out.ok) return privateJson({ number: out.number }, 201);
  return out.error === "busy" ? problem(429, "Too many reports") : problem(400, "Bad image");
}
