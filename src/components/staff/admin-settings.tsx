"use client";

import { useState } from "react";

import { useT } from "@/components/app/app-data";
import type { AdminGame } from "@/modules/games/admin";
import { TIMER_PRESETS } from "@/modules/teach/timer";
import { TEACH_HIDDEN } from "@/modules/teach/tools";

import { byGroup, GameSwitches, SettingControl, type SettingView } from "./setting-control";

/**
 * The platform's defaults, one card per group in GROUP_ORDER. The site's games sit in the games card with the
 * game break, so everything about games is in one place.
 */
export function AdminSettings({ settings, games }: { settings: SettingView[]; games: AdminGame[] }) {
  const t = useT();
  const [on, setOn] = useState(() => Object.fromEntries(games.map((g) => [g.key, g.enabled])));
  const saveGame = async (key: string, enabled: boolean) => {
    const r = await fetch("/api/v1/admin/games", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    }).catch(() => null);
    if (r?.ok) setOn((o) => ({ ...o, [key]: enabled }));
    return Boolean(r?.ok);
  };
  // JSON settings have a control only where one is drawn for them (the hidden tools, the timer's times).
  const shown = settings.filter((s) => s.type !== "json" || s.key === TEACH_HIDDEN || s.key === TIMER_PRESETS);
  const groups = byGroup(shown);
  if (!groups.some((g) => g.group === "games")) groups.push({ group: "games", items: [] });
  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("admin.settingsTitle")}</h1>
        <p className="nb-sub">{t("admin.settingsIntro")}</p>
      </section>
      <div className="nb-settings-grid">
        {groups.map(({ group, items }) => (
          <section
            key={group}
            className="nb-card nb-anim-rise nb-overflow-visible"
            aria-labelledby={`nb-admin-set-${group}`}
          >
            <h2 className="nb-h2" id={`nb-admin-set-${group}`}>
              {t(`setting.group.${group}`)}
            </h2>
            {items.map((s) => (
              <SettingControl key={s.key} setting={s} endpoint="/api/v1/admin/settings" />
            ))}
            {group === "games" && (
              <GameSwitches
                title={t("admin.games")}
                intro={t("admin.gamesIntro")}
                games={games}
                isOn={(k) => on[k] === true}
                save={saveGame}
              />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
