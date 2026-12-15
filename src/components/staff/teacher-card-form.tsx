"use client";

import { useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { AGES, HEARD_FROM, OFFERED_PLATFORMS, type TeacherCardInput } from "@/modules/teachers/shared";

type Heard = (typeof HEARD_FROM)[number] | "none";

/** "About your teaching": a few optional answers the admin sees on the teacher's card. */
export function TeacherCardForm({ card }: { card: TeacherCardInput }) {
  const t = useT();
  const [form, setForm] = useState(card);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const set = (patch: Partial<TeacherCardInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setState("idle");
  };
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const save = async () => {
    setState("saving");
    const r = await fetch("/api/v1/me/teacher-card", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    const next = r?.ok ? "saved" : "failed";
    setState(next);
    announce(t(next === "saved" ? "card.saved" : "card.failed"));
  };
  return (
    <section className="nb-card nb-anim-rise nb-stack nb-overflow-visible" aria-labelledby="nb-card-title">
      <h2 className="nb-h2" id="nb-card-title">
        {t("card.title")}
      </h2>
      <p className="nb-muted nb-m0">{t("card.intro")}</p>
      <fieldset className="nb-checks">
        <legend className="nb-label">{t("card.platforms")}</legend>
        {OFFERED_PLATFORMS.map((p) => (
          <label key={p} className="nb-check">
            <input
              type="checkbox"
              checked={form.platforms.includes(p)}
              onChange={() => set({ platforms: toggle(form.platforms, p) })}
            />
            <span>{t(`card.platform.${p}`)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="nb-checks">
        <legend className="nb-label">{t("card.ages")}</legend>
        {AGES.map((a) => (
          <label key={a} className="nb-check">
            <input
              type="checkbox"
              checked={form.ages.includes(a)}
              onChange={() => set({ ages: toggle(form.ages, a) })}
            />
            <span>{t(`card.age.${a}`)}</span>
          </label>
        ))}
      </fieldset>
      <label className="nb-field">
        <span className="nb-label">{t("card.language")}</span>
        <input
          className="nb-input"
          dir="auto"
          maxLength={80}
          value={form.studentsLanguage}
          onChange={(e) => set({ studentsLanguage: e.target.value })}
        />
      </label>
      <label className="nb-field">
        <span className="nb-label">{t("card.contact")}</span>
        <input
          className="nb-input"
          dir="auto"
          maxLength={120}
          value={form.contact}
          onChange={(e) => set({ contact: e.target.value })}
        />
      </label>
      <Select<Heard>
        label={t("card.heardFrom")}
        value={form.heardFrom ?? "none"}
        onChange={(v) => set({ heardFrom: v === "none" ? null : v })}
        options={[
          { value: "none", label: t("card.heard.none") },
          ...HEARD_FROM.map((h) => ({ value: h as Heard, label: t(`card.heard.${h}`) })),
        ]}
      />
      <div className="nb-row nb-center-y">
        <button type="button" className="nb-btn nb-btn-ok nb-w-auto" onClick={save} disabled={state === "saving"}>
          <Icon name="check" size={22} /> {t("card.save")}
        </button>
        {state === "saved" && <span className="nb-muted">{t("card.saved")}</span>}
        {state === "failed" && (
          <span className="nb-error" role="alert">
            {t("card.failed")}
          </span>
        )}
      </div>
    </section>
  );
}
