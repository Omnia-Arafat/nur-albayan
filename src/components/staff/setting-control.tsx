"use client";

import { useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Select, Stepper, Switch } from "@/components/book/controls";
import { PLAYABLE } from "@/modules/games/screens";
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

/**
 * One setting drawn from its definition: a switch, a stepper or a dropdown. Saves on change and
 * rolls back if the server refuses. The class's hidden games show as one switch per game; other JSON
 * settings have no control here yet.
 */
export function SettingControl({
  setting,
  endpoint,
  lockedTools = [],
}: {
  setting: SettingView;
  endpoint: string;
  /** Teaching tools the site leaves out, which a teacher cannot bring back (not listed). */
  lockedTools?: string[];
}) {
  if (setting.key === "games.hidden") return <HiddenGames setting={setting} endpoint={endpoint} />;
  if (setting.key === TEACH_HIDDEN) return <HiddenTools setting={setting} endpoint={endpoint} locked={lockedTools} />;
  return <ValueControl setting={setting} endpoint={endpoint} />;
}

function ValueControl({ setting, endpoint }: { setting: SettingView; endpoint: string }) {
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
}: {
  title: string;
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
  return (
    <div className="nb-setting nb-game-switches">
      <h3 className="nb-h3 nb-m0">{title}</h3>
      {intro && <p className="nb-muted nb-small nb-m0">{intro}</p>}
      {games.map((g) => (
        <Switch key={g.key} label={g.name} checked={pending[g.key] ?? isOn(g.key)} onChange={(v) => flip(g.key, v)} />
      ))}
      {error && (
        <p className="nb-error nb-m0" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** A class's hidden games: only games the site has on are listed, so a teacher cannot bring back one the admin switched off. */
function HiddenGames({ setting, endpoint }: { setting: SettingView; endpoint: string }) {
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
    />
  );
}
