"use client";

import { useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";
import { Tag } from "@/components/book/parts";
import type { IssueRow } from "@/modules/issues/service";
import { ISSUE_KINDS, ISSUE_STATUSES, type IssueStatus } from "@/modules/issues/shared";

type Show = IssueStatus | "all";
const TONE: Record<IssueStatus, string> = { new: "pink", working: "yellow", done: "lime" };

/** The problem reports, newest first, with a filter by status and kind and each report's status a press away. */
export function AdminIssues({ rows }: { rows: IssueRow[] }) {
  const t = useT();
  const [status, setStatus] = useState<Record<string, IssueStatus>>({});
  const [show, setShow] = useState<Show>("new");
  const [kind, setKind] = useState<string>("all");
  const statusOf = (r: IssueRow) => status[r.id] ?? r.status;
  const count = (s: Show) => rows.filter((r) => s === "all" || statusOf(r) === s).length;
  const shown = rows.filter((r) => (show === "all" || statusOf(r) === show) && (kind === "all" || r.kind === kind));

  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("issues.title")}</h1>
        <p className="nb-sub">{t("issues.intro")}</p>
        <div className="nb-stack nb-issue-filters">
          <Seg
            label={t("issues.show")}
            wide
            value={show}
            onChange={setShow}
            options={[
              ...ISSUE_STATUSES.map((s) => ({
                value: s as Show,
                label: `${t(`issues.status.${s}`)} (${t.num(count(s))})`,
              })),
              { value: "all", label: t("issues.all", { n: t.num(count("all")) }) },
            ]}
          />
          <Seg
            label={t("issues.kindFilter")}
            wide
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: t("issues.kindAll") },
              ...ISSUE_KINDS.map((k) => ({ value: k as string, label: t(`report.kind.${k}`) })),
            ]}
          />
        </div>
      </section>
      {shown.length ? (
        <ul className="nb-plain nb-stack">
          {shown.map((r) => (
            <Issue key={r.id} row={r} status={statusOf(r)} onStatus={(s) => setStatus((m) => ({ ...m, [r.id]: s }))} />
          ))}
        </ul>
      ) : (
        <p className="nb-card nb-muted nb-m0">{t("issues.empty")}</p>
      )}
    </div>
  );
}

function Issue({ row, status, onStatus }: { row: IssueRow; status: IssueStatus; onStatus: (s: IssueStatus) => void }) {
  const t = useT();
  const { locale } = useApp();
  const [failed, setFailed] = useState(false);
  const when = new Intl.DateTimeFormat(locale.code, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(row.createdAt),
  );
  const change = async (s: IssueStatus) => {
    if (s === status) return;
    const prev = status;
    onStatus(s);
    setFailed(false);
    const res = await fetch(`/api/v1/admin/issues/${row.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: s }),
    }).catch(() => null);
    if (res?.ok) return announce(t("issues.saved"));
    onStatus(prev);
    setFailed(true);
    announce(t("issues.failed"));
  };
  const details = Object.entries(row.context).filter(([, v]) => v !== null && v !== "");
  return (
    <li className="nb-card nb-issue">
      <div className="nb-spread">
        <h2 className="nb-h3 nb-m0">
          {t("issues.number", { n: t.num(row.number) })} · {t(`report.kind.${row.kind}`)}
        </h2>
        <span className="nb-row">
          <Tag palette={TONE[status]}>{t(`issues.status.${status}`)}</Tag>
          <time className="nb-muted nb-small" dateTime={row.createdAt}>
            {when}
          </time>
        </span>
      </div>
      <p className={`nb-m0 nb-issue-text${row.description ? "" : " nb-muted"}`}>
        {row.description || t("issues.noDesc")}
      </p>
      <dl className="nb-issue-facts">
        <dt>{t("issues.page")}</dt>
        <dd>
          <a href={row.pageUrl} dir="ltr">
            {row.pageUrl}
          </a>
        </dd>
        <dt>{t("issues.reporter")}</dt>
        <dd>
          {row.reporter ? `${row.reporter}${row.reporterRole ? ` (${row.reporterRole})` : ""}` : t("issues.anonymous")}
        </dd>
        {row.contact && (
          <>
            <dt>{t("issues.contact")}</dt>
            <dd>
              <a href={`mailto:${row.contact}`} dir="ltr">
                {row.contact}
              </a>
            </dd>
          </>
        )}
      </dl>
      {row.hasImage && (
        <figure className="nb-m0 nb-issue-shot">
          <a href={`/api/v1/admin/issues/${row.id}/image`} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/v1/admin/issues/${row.id}/image`} alt={t("issues.shot")} loading="lazy" />
          </a>
        </figure>
      )}
      {details.length > 0 && (
        <details>
          <summary>{t("issues.details")}</summary>
          <dl className="nb-issue-facts" dir="ltr">
            {details.map(([k, v]) => (
              <div key={k} className="nb-contents">
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <Seg
        label={t("issues.status")}
        value={status}
        onChange={change}
        options={ISSUE_STATUSES.map((s) => ({ value: s, label: t(`issues.status.${s}`) }))}
      />
      {failed && (
        <p className="nb-m0 nb-error" role="alert">
          {t("issues.failed")}
        </p>
      )}
    </li>
  );
}
