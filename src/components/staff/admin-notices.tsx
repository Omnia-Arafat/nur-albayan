"use client";

import { PageHead } from "@/components/book/parts";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { SearchField, Seg, Select } from "@/components/book/controls";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { matchesSearch } from "@/modules/i18n/search";
import type { NoticeRow } from "@/modules/teachers/service";
import {
  type Condition,
  type Field,
  FIELDS,
  type NoticeInput,
  recipients,
  type TeacherFacts,
} from "@/modules/teachers/shared";
import { TOOLS } from "@/modules/usage/tools";

import { useToolLabel } from "./tool-label";

const EMPTY: NoticeInput = {
  bodyAr: "",
  bodyEn: "",
  buttonAr: "",
  buttonEn: "",
  buttonUrl: "",
  display: "popup",
  conditions: [],
  to: [],
};

/** A condition's wording: "Hours on the site: at least 20", "Board mode used: at most 0". */
export function useConditionText() {
  const t = useT();
  const label = useToolLabel();
  return (c: Condition) =>
    t("notices.condText", {
      field:
        c.field === "toolUses" && c.tool
          ? t("notices.field.toolOf", { tool: label(c.tool) })
          : t(`notices.field.${c.field}`),
      op: t(`notices.op.${c.op}`),
      n: c.value,
    });
}

/**
 * The admin writes a message to teachers: its text in Arabic and English, an optional button, how it shows (a window
 * once, or a banner), and who gets it: teachers picked by name, or those who meet its conditions now. The count of
 * teachers it will reach updates as the choice changes; publishing sends it to them alone, once. A teacher's card on
 * the teachers page links here with `?to=<id>`, that teacher already picked.
 */
export function AdminNotices({ teachers, notices }: { teachers: TeacherFacts[]; notices: NoticeRow[] }) {
  const t = useT();
  const router = useRouter();
  const { catalog, locale } = useApp();
  const nu = useNumbering();
  const label = useToolLabel();
  const condText = useConditionText();
  const query = useSearchParams();
  const [draft, setDraft] = useState<NoticeInput>(() => {
    const to = (query.get("to") ?? "").split(",").filter((id) => teachers.some((f) => f.id === id));
    return { ...EMPTY, to };
  });
  const [named, setNamed] = useState(draft.to.length > 0);
  const [find, setFind] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<NoticeRow | null>(null);
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium", timeStyle: "short" });

  // What is sent: the picked teachers, or the conditions (the other half is kept while switching, not sent).
  const sending: NoticeInput = named ? { ...draft, conditions: [] } : { ...draft, to: [] };
  const reach = recipients(teachers, sending).length;
  const byName = [...teachers].sort((a, b) => a.name.localeCompare(b.name, locale.code));
  const nameOf = new Map(teachers.map((f) => [f.id, f.name]));
  const toggleTo = (id: string) =>
    set({ to: draft.to.includes(id) ? draft.to.filter((x) => x !== id) : [...draft.to, id] });
  const set = (patch: Partial<NoticeInput>) => setDraft((d) => ({ ...d, ...patch }));
  const setCond = (i: number, patch: Partial<Condition>) =>
    set({ conditions: draft.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const tools = [...TOOLS, ...catalog.games.map((g) => `game.${g.key}`)];

  const check = () => {
    if (!draft.bodyAr.trim() && !draft.bodyEn.trim()) return t("notices.err.body");
    if (draft.buttonUrl.trim() && !draft.buttonAr.trim() && !draft.buttonEn.trim()) return t("notices.err.button");
    const url = draft.buttonUrl.trim();
    if (url && !/^\/(?!\/)/.test(url) && !/^https:\/\/\S+$/.test(url)) return t("notices.err.url");
    if (!reach) return t(named ? "notices.err.noneNamed" : "notices.err.nobody");
    return "";
  };
  const ask = () => {
    const e = check();
    setError(e);
    if (e) announce(e);
    else setConfirm(true);
  };
  const publish = async () => {
    setBusy(true);
    const r = await fetch("/api/v1/admin/notices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...sending, buttonUrl: draft.buttonUrl.trim() }),
    }).catch(() => null);
    setBusy(false);
    setConfirm(false);
    if (!r?.ok) {
      setError(t("notices.err.failed"));
      announce(t("notices.err.failed"));
      return;
    }
    const { sent } = (await r.json()) as { sent: number };
    announce(t("notices.sent", { n: sent }));
    setDraft(EMPTY);
    setNamed(false);
    router.replace(t.href("/admin/notices"), { scroll: false });
    router.refresh();
  };
  const remove = async (n: NoticeRow) => {
    const r = await fetch(`/api/v1/admin/notices/${n.id}`, { method: "DELETE" }).catch(() => null);
    setRemoving(null);
    if (r?.ok) {
      announce(t("notices.removed"));
      router.refresh();
    } else announce(t("notices.err.failed"));
  };

  return (
    <div className="nb-stack-lg">
      <PageHead title={t("notices.title")} intro={t("notices.intro")} className="nb-stack">
        <h2 className="nb-h2">{t("notices.write")}</h2>
        <label className="nb-field">
          <span className="nb-label">{t("notices.bodyAr")}</span>
          <textarea
            className="nb-input"
            dir="rtl"
            lang="ar"
            rows={4}
            maxLength={2000}
            value={draft.bodyAr}
            onChange={(e) => set({ bodyAr: e.target.value })}
          />
        </label>
        <label className="nb-field">
          <span className="nb-label">{t("notices.bodyEn")}</span>
          <textarea
            className="nb-input"
            dir="ltr"
            lang="en"
            rows={4}
            maxLength={2000}
            value={draft.bodyEn}
            onChange={(e) => set({ bodyEn: e.target.value })}
          />
        </label>
        <p className="nb-muted nb-m0">{t("notices.bodyHint")}</p>
        {/* One language left empty: the teachers of the other language read this one instead, so say so. */}
        {Boolean(draft.bodyAr.trim()) !== Boolean(draft.bodyEn.trim()) && (
          <p className="nb-error nb-m0" role="status">
            {t(draft.bodyAr.trim() ? "notices.onlyAr" : "notices.onlyEn")}
          </p>
        )}

        <h2 className="nb-h2">{t("notices.button")}</h2>
        <div className="nb-notice-button">
          <label className="nb-field">
            <span className="nb-label">{t("notices.buttonAr")}</span>
            <input
              className="nb-input"
              dir="rtl"
              lang="ar"
              maxLength={60}
              value={draft.buttonAr}
              onChange={(e) => set({ buttonAr: e.target.value })}
            />
          </label>
          <label className="nb-field">
            <span className="nb-label">{t("notices.buttonEn")}</span>
            <input
              className="nb-input"
              dir="ltr"
              lang="en"
              maxLength={60}
              value={draft.buttonEn}
              onChange={(e) => set({ buttonEn: e.target.value })}
            />
          </label>
          <label className="nb-field">
            <span className="nb-label">{t("notices.buttonUrl")}</span>
            <input
              className="nb-input"
              dir="ltr"
              inputMode="url"
              maxLength={500}
              placeholder="/ar/teacher"
              value={draft.buttonUrl}
              onChange={(e) => set({ buttonUrl: e.target.value })}
            />
          </label>
        </div>

        <Seg
          label={t("notices.display")}
          showLabel
          value={draft.display}
          onChange={(display) => set({ display })}
          options={[
            { value: "popup", label: t("notices.display.popup") },
            { value: "banner", label: t("notices.display.banner") },
          ]}
        />

        <h2 className="nb-h2">{t("notices.to")}</h2>
        <Seg
          label={t("notices.to")}
          value={named ? "named" : "conditions"}
          onChange={(v) => setNamed(v === "named")}
          options={[
            { value: "conditions", label: t("notices.to.conditions") },
            { value: "named", label: t("notices.to.named") },
          ]}
        />
        {named ? (
          <>
            <SearchField
              label={t("notices.findTeacher")}
              clearLabel={t("notices.clearFind")}
              value={find}
              onChange={setFind}
            />
            <fieldset className="nb-checks">
              <legend className="nb-label">{t("notices.pick")}</legend>
              {byName
                .filter((f) => draft.to.includes(f.id) || matchesSearch(f.name, find))
                .map((f) => (
                  <label key={f.id} className="nb-check">
                    <input type="checkbox" checked={draft.to.includes(f.id)} onChange={() => toggleTo(f.id)} />
                    <span dir="auto">{f.name}</span>
                  </label>
                ))}
            </fieldset>
          </>
        ) : (
          <>
            <p className="nb-muted nb-m0">{t("notices.conditionsHint")}</p>
            <ol className="nb-stack nb-conditions">
              {draft.conditions.map((c, i) => (
                <li key={i} className="nb-condition" aria-label={t("notices.condN", { n: i + 1 })}>
                  <Select<Field>
                    label={t("notices.field")}
                    value={c.field}
                    onChange={(field) =>
                      setCond(i, { field, tool: field === "toolUses" ? (c.tool ?? tools[0]) : undefined })
                    }
                    options={FIELDS.map((f) => ({ value: f, label: t(`notices.field.${f}`) }))}
                  />
                  {c.field === "toolUses" && (
                    <Select<string>
                      label={t("notices.tool")}
                      value={c.tool ?? tools[0]}
                      onChange={(tool) => setCond(i, { tool })}
                      options={tools.map((x) => ({ value: x, label: label(x) }))}
                    />
                  )}
                  <Select<"gte" | "lte">
                    label={t("notices.opLabel")}
                    value={c.op}
                    onChange={(op) => setCond(i, { op })}
                    options={[
                      { value: "gte", label: t("notices.op.gte") },
                      { value: "lte", label: t("notices.op.lte") },
                    ]}
                  />
                  <label className="nb-field">
                    <span className="nb-label">{t(`notices.unit.${c.field}`)}</span>
                    <input
                      className="nb-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100000}
                      value={c.value}
                      onChange={(e) => setCond(i, { value: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                    />
                  </label>
                  <button
                    type="button"
                    className="nb-btn nb-btn-quiet nb-w-auto"
                    onClick={() => set({ conditions: draft.conditions.filter((_, j) => j !== i) })}
                  >
                    <Icon name="trash" size={20} /> {t("notices.removeCond")}
                  </button>
                </li>
              ))}
            </ol>
            {draft.conditions.length < 10 && (
              <button
                type="button"
                className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
                onClick={() => set({ conditions: [...draft.conditions, { field: "hours", op: "gte", value: 1 }] })}
              >
                <Icon name="check" size={20} /> {t("notices.addCond")}
              </button>
            )}
          </>
        )}

        <p className="nb-notice-reach" role="status">
          {named || draft.conditions.length
            ? t("notices.reach", { n: reach, total: teachers.length })
            : t("notices.reachAll", { n: teachers.length })}
        </p>
        {error && (
          <p className="nb-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="nb-btn nb-btn-ok nb-w-auto nb-self-start" onClick={ask} disabled={busy}>
          <Icon name="share" size={22} /> {t("notices.publish")}
        </button>
      </PageHead>

      <section className="nb-card nb-anim-rise nb-stack">
        <h2 className="nb-h2">{t("notices.sentList")}</h2>
        {notices.length ? (
          <ul className="nb-stack" role="list">
            {notices.map((n) => (
              <li key={n.id} className="nb-notice-row">
                <p className="nb-m0 nb-muted">
                  {date.format(new Date(n.sentAt))} · {t(`notices.display.${n.display}`)}
                </p>
                <p className="nb-notice-body nb-m0" dir="auto">
                  {locale.code === "ar" ? n.bodyAr || n.bodyEn : n.bodyEn || n.bodyAr}
                </p>
                <p className="nb-m0 nb-muted">
                  {n.to.length
                    ? t("notices.toNamed", {
                        names: n.to.map((id) => nameOf.get(id) ?? t("notices.goneTeacher")).join(t("a11y.sep")),
                      })
                    : n.conditions.length
                      ? n.conditions.map((c) => condText(c)).join(t("a11y.sep"))
                      : t("notices.allTeachers")}
                </p>
                <p className="nb-m0">
                  {t("notices.stats", { n: n.sent, seen: t.num(n.seen), clicked: t.num(n.clicked) })}
                </p>
                <button
                  type="button"
                  className="nb-btn nb-btn-quiet nb-w-auto nb-self-start"
                  onClick={() => setRemoving(n)}
                >
                  <Icon name="trash" size={20} /> {t("notices.remove")}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="nb-muted nb-m0">{t("notices.noneSent")}</p>
        )}
      </section>

      {confirm && (
        <Dialog
          title={t("notices.confirmTitle")}
          icon="share"
          onClose={() => setConfirm(false)}
          actions={
            <>
              <button type="button" className="nb-btn nb-btn-ok" onClick={publish} disabled={busy}>
                {t("notices.confirmYes", { n: reach })}
              </button>
              <button type="button" className="nb-btn nb-btn-soft" onClick={() => setConfirm(false)}>
                {t("notices.confirmNo")}
              </button>
            </>
          }
        >
          <p className="nb-m0">{t("notices.confirmText", { n: reach })}</p>
        </Dialog>
      )}
      {removing && (
        <Dialog
          title={t("notices.removeTitle")}
          icon="trash"
          onClose={() => setRemoving(null)}
          actions={
            <>
              <button type="button" className="nb-btn nb-btn-again" onClick={() => remove(removing)}>
                {t("notices.remove")}
              </button>
              <button type="button" className="nb-btn nb-btn-soft" onClick={() => setRemoving(null)}>
                {t("notices.confirmNo")}
              </button>
            </>
          }
        >
          <p className="nb-m0">{t("notices.removeText")}</p>
        </Dialog>
      )}
    </div>
  );
}
