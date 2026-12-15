"use client";

import { useEffect, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import type { TeacherNotice } from "@/modules/teachers/shared";

export const markNotice = (id: string, action: "seen" | "click" | "close") =>
  fetch(`/api/v1/me/notices/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action }),
    keepalive: true,
  }).catch(() => null);

/** A message's button: a page of the site opens here, another site in a new tab. */
export function NoticeButton({ n, className }: { n: TeacherNotice; className: string }) {
  if (!n.button) return null;
  const outside = n.button.url.startsWith("https://");
  return (
    <a
      className={className}
      href={n.button.url}
      onClick={() => void markNotice(n.id, "click")}
      {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {n.button.label}
    </a>
  );
}

/**
 * The admin's messages on the teacher's dashboard: a window for each new one that asks for it (once; it stays in
 * the inbox), and a banner over the page for each one shown as a banner until the teacher closes it.
 */
export function TeacherNoticesHost() {
  const t = useT();
  const { locale } = useApp();
  const [all, setAll] = useState<TeacherNotice[]>([]);
  useEffect(() => {
    let live = true;
    void fetch(`/api/v1/me/notices?locale=${locale.code}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<TeacherNotice[]>) : []))
      .then((list) => {
        if (!live) return;
        setAll(list);
        for (const n of list) if (n.display === "banner" && !n.closed && !n.seen) void markNotice(n.id, "seen");
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [locale.code]);

  const popup = all.find((n) => n.display === "popup" && !n.seen);
  const banners = all.filter((n) => n.display === "banner" && !n.closed);
  const update = (id: string, patch: Partial<TeacherNotice>) =>
    setAll((list) => list.map((n) => (n.id === id ? { ...n, ...patch } : n)));

  return (
    <>
      {banners.map((n) => (
        <div key={n.id} className="nb-card nb-notice-banner" role="region" aria-label={t("notices.fromAdmin")}>
          <Icon name="bulb" size={28} tone="yellow" />
          <p className="nb-notice-body nb-m0" dir="auto">
            {n.body}
          </p>
          <NoticeButton n={n} className="nb-btn nb-btn-ok nb-w-auto" />
          <button
            type="button"
            className="nb-dialog-x nb-notice-x"
            aria-label={t("keys.close")}
            title={t("keys.close")}
            onClick={() => {
              void markNotice(n.id, "close");
              update(n.id, { closed: true, seen: true });
            }}
          >
            <Icon name="cross" size={20} />
          </button>
        </div>
      ))}
      {popup && (
        <Dialog
          title={t("notices.fromAdmin")}
          icon="bulb"
          tone="yellow"
          onClose={() => {
            void markNotice(popup.id, "seen");
            update(popup.id, { seen: true });
          }}
          actions={<NoticeButton n={popup} className="nb-btn nb-btn-ok" />}
        >
          <p className="nb-notice-body nb-m0" dir="auto">
            {popup.body}
          </p>
        </Dialog>
      )}
    </>
  );
}

/** Every message the teacher has had, newest first, each with its button. */
export function TeacherInbox({ notices, embedded = false }: { notices: TeacherNotice[]; embedded?: boolean }) {
  const t = useT();
  const { locale } = useApp();
  useEffect(() => {
    for (const n of notices) if (!n.seen) void markNotice(n.id, "seen");
  }, [notices]);
  const date = new Intl.DateTimeFormat(locale.code, { dateStyle: "medium" });
  // On the students page: a side section, newest first, with how many are new.
  if (embedded) {
    const fresh = notices.filter((n) => !n.seen).length;
    return (
      <section className="nb-card nb-stack nb-no-print" aria-labelledby="nb-inbox">
        <h2 className="nb-h2 nb-m0" id="nb-inbox">
          {t("notices.inbox")}
        </h2>
        {fresh > 0 && <p className="nb-m0">{t("notices.newCount", { n: t.num(fresh) })}</p>}
        {notices.length ? (
          <ul className="nb-plain nb-stack" role="list">
            {notices.map((n) => (
              <li key={n.id} className="nb-notice-row">
                <p className="nb-muted nb-small nb-m0">{date.format(new Date(n.sentAt))}</p>
                <p className="nb-notice-body nb-m0" dir="auto">
                  {n.body}
                </p>
                <NoticeButton n={n} className="nb-btn nb-btn-soft nb-w-auto nb-self-start" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="nb-muted nb-m0">{t("notices.inboxEmpty")}</p>
        )}
      </section>
    );
  }
  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("notices.inbox")}</h1>
        <p className="nb-sub">{t("notices.inboxIntro")}</p>
      </section>
      {notices.length ? (
        <ul className="nb-stack" role="list">
          {notices.map((n) => (
            <li key={n.id} className="nb-card nb-notice-row">
              <p className="nb-muted nb-m0">{date.format(new Date(n.sentAt))}</p>
              <p className="nb-notice-body nb-m0" dir="auto">
                {n.body}
              </p>
              <NoticeButton n={n} className="nb-btn nb-btn-soft nb-w-auto nb-self-start" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="nb-card nb-muted">{t("notices.inboxEmpty")}</p>
      )}
    </div>
  );
}
