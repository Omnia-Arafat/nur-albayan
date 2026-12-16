"use client";

import type { z } from "zod";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Tag } from "@/components/book/parts";
import type { cardTypeRule } from "@/modules/scoring/profile";

/**
 * A card's kind in the corner of the challenge's card (the cards and the letter shapes): speed, golden (what it
 * gives) or danger (what it takes, unless mistakes cost nothing). A normal card shows nothing. `children` follows
 * the speed tag's name (the letter shapes' countdown).
 */
export function KindTag({
  kind,
  worth,
  noPenalty,
  children,
}: {
  kind: string;
  worth?: z.infer<typeof cardTypeRule>;
  noPenalty: boolean;
  children?: React.ReactNode;
}) {
  const t = useT();
  if (kind === "speed")
    return (
      <Tag palette="sky">
        <Icon name="timer" size={18} tone="sky" /> {t("cards.kind.speed")}
        {children}
      </Tag>
    );
  if (kind === "golden")
    return (
      <Tag palette="yellow">
        <Icon name="star" size={18} /> {t("cards.kind.golden", { n: worth?.correct ?? 0 })}
      </Tag>
    );
  if (kind === "danger")
    return (
      <Tag palette="salmon">
        <Icon name="warning" size={18} tone="salmon" />{" "}
        {noPenalty ? t("cards.kind.dangerSoft") : t("cards.kind.danger", { n: Math.abs(worth?.wrong ?? 0) })}
      </Tag>
    );
  return null;
}
