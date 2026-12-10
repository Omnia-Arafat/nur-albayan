"use client";

import { useState } from "react";

import { useT } from "@/components/app/app-data";
import { useSetting, useSound } from "@/components/app/sound";
import { useSpeak } from "@/components/app/speak";
import { Celebrate } from "@/components/book/celebrate";
import { Icon } from "@/components/book/icon";
import { pillVars } from "@/components/book/word";

/** The teacher's quick praise: an icon in its pill palette, and the word said with it. */
const PRAISE = [
  { icon: "star", palette: "yellow", key: "cards.praiseStar" },
  { icon: "heart", palette: "rose", key: "cards.praiseHeart" },
  { icon: "crown", palette: "lavender", key: "cards.praiseCrown" },
  { icon: "trophy", palette: "lime", key: "cards.praiseTrophy" },
] as const;

/**
 * Four round buttons for praising the learner on the spot (star, heart, crown, trophy), as on the original
 * pages. A tap plays the fanfare, says the praise aloud, pops the icon big over the page and fills the
 * screen with confetti. It gives no points: it is encouragement, not a grade.
 */
export function PraiseBar() {
  const t = useT();
  const play = useSound();
  const say = useSpeak();
  const [shown, setShown] = useState<{ n: number; i: number } | null>(null);
  const celebrate = useSetting<boolean>("sound.enabled", true) !== false;
  const praise = (i: number) => {
    play("finish");
    say(t(PRAISE[i].key));
    setShown((s) => ({ n: (s?.n ?? 0) + 1, i }));
  };
  const now = shown ? PRAISE[shown.i] : null;
  return (
    <>
      <div className="nb-praise-bar" role="toolbar" aria-label={t("cards.praise")}>
        {/* A visible name, so the round buttons read as buttons to tap, not as badges. */}
        <span className="nb-praise-label" aria-hidden="true">
          {t("cards.praiseLabel")}
        </span>
        {PRAISE.map((p, i) => (
          <button
            key={p.icon}
            type="button"
            className="nb-praise-btn nb-tr-press"
            style={pillVars(p.palette)}
            aria-label={t(p.key)}
            title={t(p.key)}
            onClick={() => praise(i)}
          >
            <Icon name={p.icon} size={26} />
          </button>
        ))}
      </div>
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
    </>
  );
}
