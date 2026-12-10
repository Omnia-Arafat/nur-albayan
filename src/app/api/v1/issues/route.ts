import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { screenshotsEnabled } from "@/modules/issues/images";
import { createIssue, senderKey } from "@/modules/issues/service";
import { issueInput } from "@/modules/issues/shared";

/** What the report form may offer here (a screenshot needs somewhere to keep it). */
export function GET() {
  return privateJson({ screenshots: screenshotsEnabled() });
}

/** "Report a problem": anyone may send one, a few an hour from one sender. */
export async function POST(req: Request) {
  const b = await body(req, issueInput);
  if (b.error) return b.error;
  // A bot that filled the hidden field is thanked and forgotten.
  if (b.data.website) return privateJson({ number: 0 }, 201);
  const db = await getDb();
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim();
  const viewer = await getViewer(db).catch(() => null);
  const out = await createIssue(
    db,
    { ...b.data, image: screenshotsEnabled() ? b.data.image : undefined },
    viewer,
    senderKey(ip, req.headers.get("user-agent") ?? ""),
  );
  if (out.ok) return privateJson({ number: out.number }, 201);
  return out.error === "busy" ? problem(429, "Too many reports") : problem(400, "Bad image");
}
