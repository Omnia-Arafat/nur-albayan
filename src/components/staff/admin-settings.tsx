"use client";

import { useState } from "react";

import { useT } from "@/components/app/app-data";
import type { AdminGame } from "@/modules/games/admin";
import { TIMER_PRESETS } from "@/modules/teach/timer";
import { TEACH_HIDDEN } from "@/modules/teach/tools";

import { GameSwitches, SettingControl, type SettingView } from "./setting-control";

export function AdminSettings({ settings, games }: { settings: SettingView[]; games: AdminGame[] }) {
  const t = useT();
  const [on, setOn] = useState(() => Object.fromEntries(games.map((g) => [g.key, g.enabled])));
  const groups = [...new Set(settings.map((s) => s.group))];
  const saveGame = async (key: string, enabled: boolean) => {
    const r = await fetch("/api/v1/admin/games", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    }).catch(() => null);
    if (r?.ok) setOn((o) => ({ ...o, [key]: enabled }));
    return Boolean(r?.ok);
  };
  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("admin.settingsTitle")}</h1>
        <p className="nb-sub">{t("admin.settingsIntro")}</p>
      </section>
      <div className="nb-grid nb-grid-320">
        <section className="nb-card nb-anim-rise">
          <GameSwitches
            level={2}
            title={t("admin.games")}
            intro={t("admin.gamesIntro")}
            games={games}
            isOn={(k) => on[k] === true}
            save={saveGame}
          />
        </section>
        {groups.map((g) => {
          const shown = settings.filter(
            (s) => s.group === g && (s.type !== "json" || s.key === TEACH_HIDDEN || s.key === TIMER_PRESETS),
          );
          if (!shown.length) return null;
          return (
            <section key={g} className="nb-card nb-anim-rise nb-overflow-visible">
              <h2 className="nb-h2">{t(`setting.group.${g}`)}</h2>
              {shown.map((s) => (
                <SettingControl key={s.key} setting={s} endpoint="/api/v1/admin/settings" />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
