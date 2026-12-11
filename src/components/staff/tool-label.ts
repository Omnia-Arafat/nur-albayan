"use client";

import { useApp, useT } from "@/components/app/app-data";

/** A counted tool's name for staff pages: a game by its name, anything else by its usage.tool.* text. */
export function useToolLabel() {
  const t = useT();
  const { catalog } = useApp();
  return (tool: string) => {
    if (tool.startsWith("game.")) {
      const key = tool.slice(5);
      return catalog.games.find((g) => g.key === key)?.name ?? key;
    }
    return t.has(`usage.tool.${tool}`) ? t(`usage.tool.${tool}`) : tool;
  };
}
