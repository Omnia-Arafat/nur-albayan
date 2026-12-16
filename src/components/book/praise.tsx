"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { announce } from "@/components/app/announce";

import { useT } from "@/components/app/app-data";
import { useDir, useShortcuts } from "@/components/app/keys";
import { useSetting, useSound } from "@/components/app/sound";
import { Dropdown } from "@/components/book/controls";
import { Celebrate } from "@/components/book/celebrate";
import { Icon } from "@/components/book/icon";
import { pillVars } from "@/components/book/word";
import { ariaKeys } from "@/modules/keyboard/keys";

/** The teacher's stickers: an icon in its pill palette, and its spoken name. */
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

type Sticker = { id: number; i: number; x: number; y: number; turn: number };

/**
 * One "Reward" button whose menu holds the stickers (star, heart, crown, trophy, and six more), like stickers on a
 * classroom board. The teacher picks one, then presses where it goes: it sticks there, on the page, until they
 * leave the page (or clear them from the same menu). Placing it plays the fanfare with a little confetti. The
 * keyboard places it too: the arrow keys move it, Enter sticks it, Escape puts it back. It gives no points.
 * A stuck sticker can be dragged to a new place, and a press on it shows a small button that removes it
 * (with the keyboard: arrows move it, Delete removes it).
 */
export function PraiseBar() {
  const t = useT();
  const play = useSound();
  const celebrate = useSetting<boolean>("sound.enabled", true) !== false;
  const [holding, setHolding] = useState<number | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [burst, setBurst] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const dragging = useRef<{ id: number; pointer: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(
    null,
  );
  const dir = useDir();
  const box = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  // B opens the menu, as a click on the button does (the menu then takes the keyboard).
  useShortcuts({ praise: () => box.current?.querySelector<HTMLButtonElement>(".nb-dropdown-btn")?.click() });
  const pick = (i: number) => {
    setHolding(i);
    setGhost({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    announce(t("sticker.placeHow", { name: t(PRAISE[i].key) }));
    requestAnimationFrame(() => layer.current?.focus());
  };
  const stick = (x: number, y: number) => {
    if (holding === null) return;
    const i = holding;
    play("finish");
    // The sticker's place on the page itself, so it stays put when the page scrolls.
    setStickers((all) => [
      ...all,
      { id: Date.now(), i, x: x + window.scrollX, y: y + window.scrollY, turn: Math.round(Math.random() * 24 - 12) },
    ]);
    setBurst((n) => n + 1);
    setHolding(null);
    setGhost(null);
    announce(t("sticker.placed", { name: t(PRAISE[i].key) }));
    box.current?.querySelector<HTMLButtonElement>(".nb-dropdown-btn")?.focus();
  };
  const drop = () => {
    setHolding(null);
    setGhost(null);
    box.current?.querySelector<HTMLButtonElement>(".nb-dropdown-btn")?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!ghost) return;
    const step = e.shiftKey ? 120 : 40;
    const at = {
      ArrowLeft: { x: ghost.x - step, y: ghost.y },
      ArrowRight: { x: ghost.x + step, y: ghost.y },
      ArrowUp: { x: ghost.x, y: ghost.y - step },
      ArrowDown: { x: ghost.x, y: ghost.y + step },
    }[e.key];
    if (at) {
      e.preventDefault();
      setGhost({
        x: Math.min(Math.max(24, at.x), window.innerWidth - 24),
        y: Math.min(Math.max(24, at.y), window.innerHeight - 24),
      });
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      stick(ghost.x, ghost.y);
    } else if (e.key === "Escape") {
      e.preventDefault();
      drop();
    }
  };
  // A press anywhere but on the chosen sticker hides its remove button.
  useEffect(() => {
    if (chosen === null) return;
    const away = (e: PointerEvent) => {
      if (!(e.target as HTMLElement | null)?.closest(".nb-sticker-wrap.on")) setChosen(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [chosen]);
  const moveTo = (id: number, x: number, y: number) =>
    setStickers((all) => all.map((s) => (s.id === id ? { ...s, x: Math.max(24, x), y: Math.max(24, y) } : s)));
  const remove = (s: Sticker) => {
    setStickers((all) => all.filter((o) => o.id !== s.id));
    setChosen(null);
    announce(t("sticker.removed", { name: t(PRAISE[s.i].key) }));
    box.current?.querySelector<HTMLButtonElement>(".nb-dropdown-btn")?.focus();
  };
  // Dragged by a mouse, a pen or a finger; a press that does not move it shows its remove button.
  const onStickerDown = (e: React.PointerEvent<HTMLButtonElement>, s: Sticker) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = { id: s.id, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, ox: s.x, oy: s.y, moved: false };
  };
  const onStickerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragging.current;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    moveTo(d.id, d.ox + dx, d.oy + dy);
  };
  const onStickerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragging.current;
    if (!d || d.pointer !== e.pointerId) return;
    dragging.current = null;
    if (!d.moved) setChosen((c) => (c === d.id ? null : d.id));
    else setChosen(null);
  };
  const onStickerKey = (e: React.KeyboardEvent<HTMLButtonElement>, s: Sticker) => {
    const step = e.shiftKey ? 120 : 40;
    const at = {
      ArrowLeft: { x: s.x - step, y: s.y },
      ArrowRight: { x: s.x + step, y: s.y },
      ArrowUp: { x: s.x, y: s.y - step },
      ArrowDown: { x: s.x, y: s.y + step },
    }[e.key];
    if (at) {
      e.preventDefault();
      moveTo(s.id, at.x, at.y);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(s);
    } else if (e.key === "Escape") {
      setChosen(null);
    }
  };
  const held = holding === null ? null : PRAISE[holding];
  return (
    <span ref={box} className="nb-contents">
      {/* One "Reward" button in every view; its menu holds the stickers, so the bar stays short. */}
      <Dropdown
        label={t("cards.praise")}
        className="nb-praise-menu"
        keyshortcuts={ariaKeys("praise", dir)}
        trigger={
          <b>
            <Icon name="trophy" size={22} /> {t("cards.praiseLabel")}
          </b>
        }
        groups={[
          {
            items: PRAISE.map((p, i) => ({
              key: p.icon,
              label: t(p.key),
              icon: <Icon name={p.icon} size={24} />,
              onSelect: () => pick(i),
            })),
          },
          ...(stickers.length
            ? [
                {
                  items: [
                    {
                      key: "clear",
                      label: t("sticker.clear", { n: t.num(stickers.length) }),
                      icon: <Icon name="trash" size={22} />,
                      onSelect: () => {
                        setStickers([]);
                        announce(t("sticker.cleared"));
                      },
                    },
                  ],
                },
              ]
            : []),
        ]}
      />
      {/* Nothing until the first sticker, so the server's page and the first client render agree. */}
      {(stickers.length > 0 || held || burst > 0) &&
        createPortal(
          <>
            {stickers.length > 0 && (
              <div className="nb-sticker-layer">
                {stickers.map((s) => (
                  <span
                    key={s.id}
                    className={chosen === s.id ? "nb-sticker-wrap on" : "nb-sticker-wrap"}
                    style={{ left: s.x, top: s.y }}
                  >
                    <button
                      type="button"
                      className="nb-sticker nb-anim-pop"
                      title={t("sticker.title")}
                      aria-label={t("sticker.item", { name: t(PRAISE[s.i].key) })}
                      style={{ ...pillVars(PRAISE[s.i].palette), "--turn": `${s.turn}deg` } as React.CSSProperties}
                      onPointerDown={(e) => onStickerDown(e, s)}
                      onPointerMove={onStickerMove}
                      onPointerUp={onStickerUp}
                      onPointerCancel={onStickerUp}
                      onKeyDown={(e) => onStickerKey(e, s)}
                    >
                      <Icon name={PRAISE[s.i].icon} size={64} />
                    </button>
                    {chosen === s.id && (
                      <button
                        type="button"
                        className="nb-sticker-x"
                        title={t("sticker.remove", { name: t(PRAISE[s.i].key) })}
                        aria-label={t("sticker.remove", { name: t(PRAISE[s.i].key) })}
                        onClick={() => remove(s)}
                      >
                        <Icon name="cross" size={22} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
            {held && ghost && (
              // While a sticker is in hand, the whole screen takes the press that sticks it.
              <div
                ref={layer}
                className="nb-sticker-place"
                role="application"
                tabIndex={-1}
                aria-label={t("sticker.placeHow", { name: t(held.key) })}
                onPointerMove={(e) => setGhost({ x: e.clientX, y: e.clientY })}
                onPointerDown={(e) => {
                  e.preventDefault();
                  stick(e.clientX, e.clientY);
                }}
                onKeyDown={onKey}
              >
                <span className="nb-sticker-hint" aria-hidden="true">
                  {t("sticker.hint")}
                </span>
                <span
                  className="nb-sticker nb-sticker-ghost"
                  aria-hidden="true"
                  style={{ ...pillVars(held.palette), left: ghost.x, top: ghost.y }}
                >
                  <Icon name={held.icon} size={64} />
                </span>
              </div>
            )}
            {celebrate && burst > 0 && <Celebrate key={burst} burst={1000 + burst} />}
          </>,
          document.body,
        )}
    </span>
  );
}
