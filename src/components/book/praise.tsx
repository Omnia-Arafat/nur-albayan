"use client";

import { useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { useDir, useShortcuts } from "@/components/app/keys";
import { useSetting, useSound } from "@/components/app/sound";
import { Dropdown } from "@/components/book/controls";
import { Celebrate } from "@/components/book/celebrate";
import { Icon } from "@/components/book/icon";
import { pillVars } from "@/components/book/word";
import { ariaKeys } from "@/modules/keyboard/keys";

/** The teacher's quick praise: an icon in its pill palette, and the word shown with it. */
const PRAISE = [
  { icon: "star", palette: "yellow", key: "cards.praiseStar" },
  { icon: "heart", palette: "rose", key: "cards.praiseHeart" },
  { icon: "crown", palette: "lavender", key: "cards.praiseCrown" },
  { icon: "trophy", palette: "lime", key: "cards.praiseTrophy" },
  { icon: "check", palette: "sky", key: "cards.praiseCheck" },
  { icon: "certificate", palette: "peach", key: "cards.praiseCertificate" },
  { icon: "bulb", palette: "yellow", key: "cards.praiseBulb" },
  { icon: "ladder", palette: "salmon", key: "cards.praiseLadder" },
  { icon: "candle", palette: "pink", key: "cards.praiseCandle" },
  { icon: "flag", palette: "lime", key: "cards.praiseFlag" },
] as const;

/**
 * One "Reward" button whose menu praises the learner on the spot (star, heart, crown, trophy, and six more), as on the original
 * pages. A choice plays the fanfare, pops the icon big over the page and fills the
 * screen with confetti. It gives no points: it is encouragement, not a grade.
 */
export function PraiseBar() {
  const t = useT();
  const play = useSound();
  const [shown, setShown] = useState<{ n: number; i: number } | null>(null);
  const celebrate = useSetting<boolean>("sound.enabled", true) !== false;
  const praise = (i: number) => {
    play("finish");
    setShown((s) => ({ n: (s?.n ?? 0) + 1, i }));
  };
  const now = shown ? PRAISE[shown.i] : null;
  const dir = useDir();
  const box = useRef<HTMLSpanElement>(null);
  // B opens the menu, as a click on the button does (the menu then takes the keyboard).
  useShortcuts({ praise: () => box.current?.querySelector<HTMLButtonElement>(".nb-dropdown-btn")?.click() });
  return (
    <span ref={box} className="nb-contents">
      {/* One "Reward" button in every view; its menu holds the four praises, so the bar stays short. */}
      <Dropdown
        label={t("cards.praise")}
        className="nb-praise-menu"
        keyshortcuts={ariaKeys("praise", dir)}
        trigger={
          <b>
            <Icon name="star" size={22} /> {t("cards.praiseLabel")}
          </b>
        }
        groups={[
          {
            items: PRAISE.map((p, i) => ({
              key: p.icon,
              label: t(p.key),
              icon: <Icon name={p.icon} size={24} />,
              onSelect: () => praise(i),
            })),
          },
        ]}
      />
      {shown && now && (
        <>
          {celebrate && <Celebrate burst={1000 + shown.n} big />}
          <span className="nb-praise-wrap" role="status">
            <span key={shown.n} className="nb-praise-pop nb-anim-cheer" style={pillVars(now.palette)}>
              <Icon name={now.icon} size={72} />
              <span>{t(now.key)}</span>
            </span>
          </span>
        </>
      )}
    </span>
  );
}
