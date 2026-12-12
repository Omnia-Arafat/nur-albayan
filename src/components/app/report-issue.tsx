"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { ISSUE_KINDS, type IssueKind, MAX_IMAGE_BYTES } from "@/modules/issues/shared";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

/**
 * "Report a problem": a flag button in the top bar of every screen (the site header, the lesson bar, the staff
 * header). It opens a small window over the page, so the reporter stays where the problem is; the page, the device
 * and the reading settings go with the report without being typed. `className` gives it the look of its bar.
 */
export function ReportIssue({ className }: { className: string }) {
  const t = useT();
  const path = usePathname();
  const { catalog } = useApp();
  const [open, setOpen] = useState(false);
  // The projector board fills the screen and has no bar; the administrator may switch reports off.
  if (/\/board(\/|$)/.test(path) || catalog.settings["issues.enabled"] === false) return null;
  return (
    <>
      <button
        type="button"
        className={`${className} nb-report-btn nb-tr-press`}
        aria-label={t("report.button")}
        title={t("report.button")}
        onClick={() => setOpen(true)}
      >
        <Icon name="flag" size={20} />
      </button>
      {open && <ReportDialog onClose={() => setOpen(false)} />}
    </>
  );
}

type Sent = { state: "form" } | { state: "sending" } | { state: "sent"; number: number };

/** Where in the site the report was made, and how the page looked to the reporter. Nothing typed, nothing private. */
function useContext() {
  const { locale } = useApp();
  const settings = active(useDevice())?.settings ?? {};
  return () => {
    const url = new URL(window.location.href);
    const page =
      url.pathname.match(/\/(?:cards|lesson|review|placement)\/(\d+)/)?.[1] ?? url.searchParams.get("from") ?? null;
    const game = url.pathname.match(/\/games\/([a-z0-9-]+)/)?.[1] ?? null;
    const root = document.documentElement.dataset;
    const out: Record<string, string | number | boolean | null> = {
      bookPage: page,
      game,
      locale: locale.code,
      browser: navigator.userAgent.slice(0, 300),
      language: navigator.language,
      screen: `${window.innerWidth}x${window.innerHeight}`,
      pixelRatio: Math.round(window.devicePixelRatio * 100) / 100,
      theme: root.theme ?? null,
      fontScale: root.fontScale ?? null,
      colours: root.colours ?? null,
      motion: root.motion ?? null,
    };
    // The learner's own settings (sound, board mode, font...), plain values only.
    for (const [k, v] of Object.entries(settings).slice(0, 25))
      if (v === null || ["string", "number", "boolean"].includes(typeof v))
        out[`setting.${k}`] = typeof v === "string" ? v.slice(0, 120) : (v as number | boolean | null);
    return { pageUrl: (url.pathname + url.search).slice(0, 500), context: out };
  };
}

/** Shrinks a picture to a JPEG small enough to send (the long side at most 1600px). */
async function toJpeg(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.6, 0.45, 0.3]) {
      const url = canvas.toDataURL("image/jpeg", q);
      if ((url.length - 23) * 0.75 <= MAX_IMAGE_BYTES) return url;
    }
  } catch {
    // Not a picture the browser can read.
  }
  return null;
}

export function ReportDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const context = useContext();
  const [kind, setKind] = useState<IssueKind | null>(null);
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [image, setImage] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<Sent>({ state: "form" });
  const [shots, setShots] = useState(false);
  const kinds = useRef<HTMLDivElement>(null);
  const desc = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const addShot = useRef<HTMLButtonElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);

  // Screenshots are offered only where the site can keep them.
  useEffect(() => {
    fetch("/api/v1/issues")
      .then((r) => r.json())
      .then((d: { screenshots?: boolean }) => setShots(Boolean(d.screenshots)))
      .catch(() => setShots(false));
  }, []);
  useEffect(() => {
    if (sent.state === "sent") thanks.current?.focus();
  }, [sent.state]);

  const fail = (text: string, focus?: HTMLElement | null) => {
    setError(text);
    announce(text);
    focus?.focus();
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    const url = await toJpeg(f);
    if (!url) return fail(t("report.err.image"), addShot.current);
    setImage({ url, name: f.name });
    setError("");
    announce(t("report.shot.added", { name: f.name }));
  };
  const send = async () => {
    if (!kind) return fail(t("report.err.kind"), kinds.current?.querySelector("button"));
    if (kind === "other" && !description.trim()) return fail(t("report.err.desc"), desc.current);
    setError("");
    setSent({ state: "sending" });
    try {
      const res = await fetch("/api/v1/issues", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind,
          description: description.trim(),
          contact: contact.trim() || undefined,
          image: image?.url,
          website,
          ...context(),
        }),
      });
      if (res.ok) {
        const { number } = (await res.json()) as { number: number };
        setSent({ state: "sent", number });
        announce(t("report.thanks", { n: t.num(number) }));
        return;
      }
      setSent({ state: "form" });
      fail(t(res.status === 429 ? "report.err.many" : "report.err.failed"));
    } catch {
      setSent({ state: "form" });
      fail(t("report.err.failed"));
    }
  };

  if (sent.state === "sent")
    return (
      <Dialog
        title={t("report.title")}
        icon="flag"
        onClose={onClose}
        actions={
          <button type="button" className="nb-btn nb-btn-ok" onClick={onClose}>
            {t("report.close")}
          </button>
        }
      >
        <p ref={thanks} tabIndex={-1} className="nb-m0 nb-report-thanks">
          <Icon name="check" size={28} /> {t("report.thanks", { n: t.num(sent.number) })}
        </p>
      </Dialog>
    );

  const busy = sent.state === "sending";
  return (
    <Dialog
      title={t("report.title")}
      icon="flag"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="nb-btn nb-btn-ok" onClick={send} disabled={busy}>
            {t(busy ? "report.sending" : "report.send")}
          </button>
          <button type="button" className="nb-btn nb-btn-quiet" onClick={onClose}>
            {t("report.cancel")}
          </button>
        </>
      }
    >
      <form className="nb-report-form" onSubmit={(e) => (e.preventDefault(), send())}>
        <div ref={kinds} className="nb-report-kinds" role="group" aria-label={t("report.kind")}>
          <span className="nb-label" aria-hidden="true">
            {t("report.kind")}
          </span>
          {ISSUE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className="nb-btn nb-btn-soft nb-tr-state"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setError("");
              }}
            >
              {t(`report.kind.${k}`)}
            </button>
          ))}
        </div>
        <label className="nb-field">
          <span className="nb-label">{t(kind === "other" ? "report.desc.required" : "report.desc")}</span>
          <textarea
            ref={desc}
            className="nb-input"
            rows={3}
            maxLength={2000}
            value={description}
            required={kind === "other"}
            aria-invalid={kind === "other" && error === t("report.err.desc") ? true : undefined}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="nb-field">
          <span className="nb-label">{t("report.contact")}</span>
          <input
            className="nb-input"
            type="email"
            autoComplete="email"
            maxLength={200}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </label>
        {/* A field people never see: bots that fill every field give themselves away. */}
        <label className="nb-honey" aria-hidden="true">
          website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
        {shots && (
          <div className="nb-field">
            <span className="nb-label" id="nb-report-shot">
              {t("report.shot")}
            </span>
            {image ? (
              <div className="nb-report-shot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={t("report.shot.alt")} />
                <button
                  type="button"
                  className="nb-btn nb-btn-quiet"
                  onClick={() => {
                    setImage(null);
                    announce(t("report.shot.removed"));
                    requestAnimationFrame(() => addShot.current?.focus());
                  }}
                >
                  <Icon name="trash" /> {t("report.shot.remove")}
                </button>
              </div>
            ) : (
              <>
                {/* The browser's own file field speaks its own language; a button in the site's opens it instead. */}
                <input
                  ref={file}
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    pick(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  ref={addShot}
                  type="button"
                  className="nb-btn nb-btn-soft nb-self-start"
                  aria-describedby="nb-report-shot"
                  onClick={() => file.current?.click()}
                >
                  <Icon name="album" /> {t("report.shot.add")}
                </button>
              </>
            )}
          </div>
        )}
        <p className="nb-m0 nb-muted nb-small">{t("report.auto")}</p>
        <p className="nb-m0 nb-error" role="alert">
          {error}
        </p>
      </form>
    </Dialog>
  );
}
