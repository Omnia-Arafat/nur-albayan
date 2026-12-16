"use client";

import { useId, useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Select, Stepper, Switch } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { PLAYABLE } from "@/modules/games/screens";
import { clock, TIMER_MAX, TIMER_PRESETS } from "@/modules/teach/timer";
import { LOCKABLE, LOCKED_KEY, TEXT_MAX } from "@/modules/settings/shared";
import { TEACH_HIDDEN, TEACH_TOOLS } from "@/modules/teach/tools";

export type SettingView = {
  key: string;
  type: string;
  options: string[] | null;
  min: number | null;
  max: number | null;
  step: number | null;
  value: unknown;
  group: string;
};

/** The order setting groups appear in, on the admin's and the teacher's settings pages alike. */
export const GROUP_ORDER = [
  "lesson",
  "display",
  "sound",
  "games",
  "gamification",
  "lock",
  "teach",
  "timer",
  "site",
  "guests",
  "issues",
];

/** Settings split into their groups, in GROUP_ORDER (a group not listed there comes last). */
export function byGroup<T extends { group: string }>(settings: T[]) {
  const rank = (g: string) => (GROUP_ORDER.includes(g) ? GROUP_ORDER.indexOf(g) : GROUP_ORDER.length);
  return [...new Set(settings.map((s) => s.group))]
    .sort((a, b) => rank(a) - rank(b))
    .map((group) => ({ group, items: settings.filter((s) => s.group === group) }));
}

/**
 * One setting drawn from its definition: a switch, a stepper or a dropdown. Saves on change and
 * rolls back if the server refuses. The class's hidden games show as one switch per game; other JSON
 * settings have no control here yet.
 */
export function SettingControl({
  setting,
  endpoint,
  lockedTools = [],
  nested,
  onSaved,
}: {
  setting: SettingView;
  endpoint: string;
  /** Told the value once the server took it (switches, steppers and dropdowns). */
  onSaved?: (value: unknown) => void;
  /** Inside a group that has its own heading (h3), so a list's heading is an h4. */
  nested?: boolean;
  /** Teaching tools the site leaves out, which a teacher cannot bring back (not listed). */
  lockedTools?: string[];
}) {
  if (setting.key === "games.hidden") return <HiddenGames setting={setting} endpoint={endpoint} nested={nested} />;
  if (setting.key === TIMER_PRESETS) return <TimerPresets setting={setting} endpoint={endpoint} />;
  if (setting.key === TEACH_HIDDEN) return <HiddenTools setting={setting} endpoint={endpoint} locked={lockedTools} />;
  if (setting.key === LOCKED_KEY) return <LockedSettings setting={setting} endpoint={endpoint} />;
  if (setting.type === "string") return <TextSetting setting={setting} endpoint={endpoint} />;
  return <ValueControl setting={setting} endpoint={endpoint} onSaved={onSaved} />;
}

/** A short text (the site's announcement): typed, then saved with its own button so nothing goes out half written. */
function TextSetting({ setting, endpoint }: { setting: SettingView; endpoint: string }) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState(typeof setting.value === "string" ? setting.value : "");
  const [saved, setSaved] = useState(text);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const save = async (value: string) => {
    setStatus(null);
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value }),
    }).catch(() => null);
    if (r?.ok) {
      setSaved(value);
      setText(value);
      setStatus({ ok: true, msg: t(value ? "setting.textSaved" : "setting.textCleared") });
    } else
      setStatus({
        ok: false,
        msg: t("admin.saveFailed", { error: ((await r?.json().catch(() => ({}))) as { title?: string })?.title ?? "" }),
      });
  };
  return (
    <div className="nb-setting nb-stack">
      <label className="nb-field" htmlFor={id}>
        <span className="nb-label">{t(`setting.${setting.key}`)}</span>
        <span className="nb-muted nb-small">{t(`setting.${setting.key}Intro`)}</span>
      </label>
      <textarea
        id={id}
        className="nb-input"
        rows={3}
        maxLength={TEXT_MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="nb-row nb-row-btns">
        <button
          type="button"
          className="nb-btn nb-btn-ok nb-w-auto"
          disabled={text.trim() === saved}
          onClick={() => save(text.trim())}
        >
          {t("setting.textSave")}
        </button>
        {saved && (
          <button type="button" className="nb-btn nb-btn-quiet nb-w-auto" onClick={() => save("")}>
            {t("setting.textClear")}
          </button>
        )}
      </div>
      <p className={status && !status.ok ? "nb-error nb-m0" : "nb-muted nb-m0"} role="status">
        {status?.msg ?? ""}
      </p>
    </div>
  );
}

/**
 * The settings a teacher fixes for a class, one switch each (on = locked): a learner in the class then sees it
 * set by their teacher and cannot change it for themselves.
 */
function LockedSettings({ setting, endpoint }: { setting: SettingView; endpoint: string }) {
  const t = useT();
  const [locked, setLocked] = useState<string[]>(
    Array.isArray(setting.value) ? setting.value.filter((x): x is string => typeof x === "string") : [],
  );
  const sent = useRef(locked);
  const [error, setError] = useState<string | null>(null);
  const flip = async (key: string, on: boolean) => {
    const apply = (list: string[], lock: boolean) =>
      lock ? [...new Set([...list, key])] : list.filter((k) => k !== key);
    sent.current = apply(sent.current, on);
    setLocked(sent.current);
    setError(null);
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value: sent.current }),
    }).catch(() => null);
    if (!r?.ok) {
      sent.current = apply(sent.current, !on);
      setLocked(sent.current);
      setError(t("admin.saveFailed", { error: key }));
    }
  };
  return (
    <div className="nb-setting nb-stack">
      <p className="nb-muted nb-small nb-m0">{t("setting.class.lockedIntro")}</p>
      {LOCKABLE.map((key) => (
        <Switch
          key={key}
          label={t("setting.lockN", { name: t(`setting.${key}`) })}
          checked={locked.includes(key)}
          onChange={(v) => flip(key, v)}
        />
      ))}
      {error && (
        <p className="nb-error nb-m0" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ValueControl({
  setting,
  endpoint,
  onSaved,
}: {
  setting: SettingView;
  endpoint: string;
  onSaved?: (value: unknown) => void;
}) {
  const t = useT();
  const [value, setValue] = useState(setting.value);
  const [error, setError] = useState<string | null>(null);
  const label = t(`setting.${setting.key}`);
  const save = async (v: unknown) => {
    const before = value;
    setValue(v);
    setError(null);
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value: v }),
    });
    if (r.ok && setting.group === "teach") window.dispatchEvent(new Event("nb-teach-tools"));
    if (r.ok && setting.group === "timer") window.dispatchEvent(new Event("nb-timer"));
    if (r.ok) onSaved?.(v);
    if (!r.ok) {
      setValue(before);
      setError(
        t("admin.saveFailed", { error: ((await r.json().catch(() => ({}))) as { title?: string }).title ?? r.status }),
      );
    }
  };
  const control =
    setting.type === "boolean" ? (
      <Switch label={label} checked={value === true} onChange={save} />
    ) : setting.type === "integer" ? (
      <Stepper
        label={label}
        value={Number(value)}
        min={setting.min}
        max={setting.max}
        step={setting.step}
        format={t.num}
        lessLabel={t("stepper.less")}
        moreLabel={t("stepper.more")}
        onChange={save}
      />
    ) : setting.type === "enum" ? (
      <Select
        label={label}
        value={String(value)}
        options={(setting.options ?? []).map((o) => ({ value: o, label: t(`option.${o}`) }))}
        onChange={save}
      />
    ) : null;
  if (!control) return null;
  return (
    <div className="nb-setting">
      {control}
      {error && (
        <p className="nb-error nb-m0" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * One switch per game the site has on, for a list of games to show or hide (on = shown). Saves each
 * change on its own and rolls it back if the server refuses.
 */
export function GameSwitches({
  title,
  intro,
  games,
  isOn,
  save,
  nested,
  folded,
}: {
  title: string;
  /** Inside a group that has its own h3: the title is an h4. */
  nested?: boolean;
  /** Folded under its title (and how many are on) until opened, for a long list. */
  folded?: boolean;
  intro?: string;
  games: { key: string; name: string }[];
  isOn: (key: string) => boolean;
  save: (key: string, on: boolean) => Promise<boolean>;
}) {
  const t = useT();
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const flip = async (key: string, on: boolean) => {
    setPending((p) => ({ ...p, [key]: on }));
    setError(null);
    const ok = await save(key, on);
    setPending(({ [key]: _done, ...rest }) => rest);
    if (!ok) setError(t("admin.saveFailed", { error: key }));
  };
  const list = (
    <>
      {intro && <p className="nb-muted nb-small nb-m0">{intro}</p>}
      {games.map((g) => (
        <Switch key={g.key} label={g.name} checked={pending[g.key] ?? isOn(g.key)} onChange={(v) => flip(g.key, v)} />
      ))}
      {error && (
        <p className="nb-error nb-m0" role="alert">
          {error}
        </p>
      )}
    </>
  );
  if (folded) {
    const on = games.filter((g) => pending[g.key] ?? isOn(g.key)).length;
    return (
      <details className="nb-setting nb-game-switches nb-details">
        <summary>
          {title} <span className="nb-muted">({t("teach.toolsCount", { n: t.num(on), total: t.num(games.length) })})</span>
        </summary>
        {list}
      </details>
    );
  }
  return (
    <div className="nb-setting nb-game-switches">
      {nested ? <h4 className="nb-h3 nb-m0">{title}</h4> : <h3 className="nb-h3 nb-m0">{title}</h3>}
      {list}
    </div>
  );
}

/** A class's hidden games: only games the site has on are listed, so a teacher cannot bring back one the admin switched off. */
function HiddenGames({ setting, endpoint, nested }: { setting: SettingView; endpoint: string; nested?: boolean }) {
  const t = useT();
  const { catalog } = useApp();
  const [hidden, setHidden] = useState<string[]>(
    Array.isArray(setting.value) ? setting.value.filter((x): x is string => typeof x === "string") : [],
  );
  // The list as last sent, so a second switch flipped before the first save returns keeps both changes.
  const sent = useRef(hidden);
  const save = async (key: string, on: boolean) => {
    const apply = (list: string[], show: boolean) =>
      show ? list.filter((k) => k !== key) : [...new Set([...list, key])];
    const next = apply(sent.current, on);
    sent.current = next;
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value: next }),
    }).catch(() => null);
    if (!r?.ok) sent.current = apply(sent.current, !on);
    setHidden(sent.current);
    return Boolean(r?.ok);
  };
  return (
    <GameSwitches
      nested={nested}
      title={t("setting.games.hidden")}
      intro={t("setting.games.hiddenIntro")}
      games={catalog.games.filter((g) => PLAYABLE.has(g.key))}
      isOn={(k) => !hidden.includes(k)}
      save={save}
    />
  );
}

/** The teaching tools shown in the side bar (on = shown); tools the site leaves out are not listed. */
function HiddenTools({ setting, endpoint, locked }: { setting: SettingView; endpoint: string; locked: string[] }) {
  const t = useT();
  const [hidden, setHidden] = useState<string[]>(
    Array.isArray(setting.value) ? setting.value.filter((x): x is string => typeof x === "string") : [],
  );
  // The list as last sent, so a second switch flipped before the first save returns keeps both changes.
  const sent = useRef(hidden);
  const save = async (key: string, on: boolean) => {
    const apply = (list: string[], show: boolean) =>
      show ? list.filter((k) => k !== key) : [...new Set([...list, key])];
    sent.current = apply(sent.current, on);
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value: sent.current }),
    }).catch(() => null);
    if (!r?.ok) sent.current = apply(sent.current, !on);
    else window.dispatchEvent(new Event("nb-teach-tools"));
    setHidden(sent.current);
    return Boolean(r?.ok);
  };
  return (
    <GameSwitches
      title={t("teach.toolsShown")}
      games={TEACH_TOOLS.filter((k) => !locked.includes(k)).map((k) => ({ key: k, name: t(`teach.tool.${k}`) }))}
      isOn={(k) => !hidden.includes(k)}
      save={save}
      folded
    />
  );
}

/** The timer's ready-made times: each can be taken out, and a new one added from minutes and seconds. */
function TimerPresets({ setting, endpoint }: { setting: SettingView; endpoint: string }) {
  const t = useT();
  const [times, setTimes] = useState<number[]>(
    Array.isArray(setting.value) ? setting.value.filter((x): x is number => Number.isInteger(x)) : [],
  );
  const [mins, setMins] = useState(2);
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const shown = (s: number) => clock(s, t.num);
  const save = async (next: number[]) => {
    setError(null);
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: setting.key, value: next }),
    }).catch(() => null);
    if (!r?.ok) {
      setError(t("admin.saveFailed", { error: r?.status ?? "" }));
      return;
    }
    setTimes(((await r.json()) as { value: number[] }).value);
    window.dispatchEvent(new Event("nb-timer"));
  };
  const add = mins * 60 + secs;
  return (
    <div className="nb-setting nb-stack-sm">
      <h3 className="nb-h3 nb-m0">{t("timer.presets")}</h3>
      <ul className="nb-plain nb-timer-presets">
        {times.map((x) => (
          <li key={x}>
            <span className="nb-tag nb-timer-chip">
              <span dir="ltr">{shown(x)}</span>
              <button
                type="button"
                className="nb-timer-chip-x"
                aria-label={t("timer.removePreset", { time: shown(x) })}
                disabled={times.length <= 1}
                onClick={() => save(times.filter((y) => y !== x))}
              >
                <Icon name="cross" size={18} />
              </button>
            </span>
          </li>
        ))}
      </ul>
      <Stepper
        label={t("timer.minutes")}
        value={mins}
        min={0}
        max={99}
        format={t.num}
        lessLabel={t("stepper.less")}
        moreLabel={t("stepper.more")}
        onChange={setMins}
      />
      <Stepper
        label={t("timer.seconds")}
        value={secs}
        min={0}
        max={55}
        step={5}
        format={t.num}
        lessLabel={t("stepper.less")}
        moreLabel={t("stepper.more")}
        onChange={setSecs}
      />
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
        disabled={add < 5 || add > TIMER_MAX || times.includes(add) || times.length >= 8}
        onClick={() => save([...times, add])}
      >
        {t("timer.addPreset", { time: shown(add) })}
      </button>
      {error && (
        <p className="nb-error nb-m0" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
