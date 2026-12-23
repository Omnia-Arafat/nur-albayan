"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { Tag } from "@/components/book/parts";
import { type Action, actionOf, ariaKeys, capsFor, type Dir, ownsKey, SHORTCUT_GROUPS } from "@/modules/keyboard/keys";

import { announce } from "./announce";
import { useApp, useT } from "./app-data";

export const useDir = () => useApp().locale.dir as Dir;

/**
 * Runs a screen's handlers for its shortcuts. Keys a focused control needs (typing, choosing, pressing)
 * stay with that control, and nothing fires while a modal sheet is open. `when` can hold the keys back,
 * for example while the reader is scrolled out of sight.
 */
export function useShortcuts(
  handlers: Partial<Record<Action, () => void>>,
  when?: (e: KeyboardEvent) => boolean,
  /** The handlers belong to a sheet that is open itself (a word shown in a dialog): they run inside it. */
  inModal = false,
) {
  const dir = useDir();
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const modal = document.querySelector("[data-nb-modal]");
    if (e.defaultPrevented || (modal && !(inModal && modal.contains(document.activeElement)))) return;
    const action = actionOf(e, dir, Object.keys(handlers) as Action[]);
    if (!action || ownsKey(e.target, e.key) || (when && !when(e))) return;
    e.preventDefault();
    // Holding the Listen key down plays once, not on and off.
    if (e.repeat && action === "cards.listen") return;
    handlers[action]?.();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
}

/**
 * 1 marks a read right and 2 wrong, wherever a teacher marks one (pass nothing while there is nothing to mark).
 * Give the two buttons aria-keyshortcuts from `ariaKeys("grade.right" | "grade.wrong", dir)`.
 */
export function useGradeKeys(right?: () => void, wrong?: () => void, inModal = false) {
  useShortcuts(right && wrong ? { "grade.right": right, "grade.wrong": wrong } : {}, undefined, inModal);
}

/**
 * A "right" and a "wrong" grade button, with the right one (the green main button) on the right in both languages:
 * first in the markup for Arabic, last for English. The order is set in the markup, not with CSS, so what the eye
 * sees, the Tab order and a screen reader all agree.
 */
export function GradePair({ right, wrong }: { right: React.ReactNode; wrong: React.ReactNode }) {
  return useDir() === "rtl" ? (
    <>
      {right}
      {wrong}
    </>
  ) : (
    <>
      {wrong}
      {right}
    </>
  );
}

/**
 * The "Right" and "Try again" pair, wherever a read is marked: a lesson, the mistakes bank, the placement test and
 * the word games. `keys` names the shortcut set shown on the buttons ("cards" while reading cards, "grade" where a
 * teacher marks). A tap keeps the focus where it was, so the keys go on working. `focusId` names the "Right" button,
 * for a screen that moves the focus to it.
 */
export function GradeButtons({
  onGrade,
  keys = "cards",
  disabled,
  focusId,
}: {
  onGrade: (grade: "correct" | "wrong") => void;
  keys?: "cards" | "grade";
  disabled?: boolean;
  focusId?: string;
}) {
  const t = useT();
  const dir = useDir();
  return (
    <GradePair
      right={
        <button
          id={focusId}
          type="button"
          className="nb-btn nb-btn-ok nb-btn-big"
          aria-keyshortcuts={ariaKeys(keys === "cards" ? "cards.right" : "grade.right", dir)}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onGrade("correct")}
        >
          <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} /> {t("lesson.right")}
        </button>
      }
      wrong={
        <button
          type="button"
          className="nb-btn nb-btn-again nb-btn-big"
          aria-keyshortcuts={ariaKeys(keys === "cards" ? "cards.again" : "grade.wrong", dir)}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onGrade("wrong")}
        >
          {t("lesson.again")}
        </button>
      }
    />
  );
}

/** The grade pair under a card being read, in the strip that stays in reach at the foot of a phone's screen. */
export function ReadGrade(props: React.ComponentProps<typeof GradeButtons>) {
  return (
    <div className="nb-focus-btns">
      <GradeButtons {...props} />
    </div>
  );
}

/** A read already marked, said with the pair's own words: on a recorded homework's card, for the parent and teacher. */
export function GradeTag({ mark }: { mark: "correct" | "wrong" }) {
  const t = useT();
  return (
    <Tag palette={mark === "correct" ? "lime" : "salmon"}>
      {mark === "correct" ? t("lesson.right") : t("lesson.again")}
    </Tag>
  );
}

/** A key cap, as printed in the shortcut sheet and hints. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="nb-kbd">{children}</kbd>;
}

/** The caps for an action in the current reading direction. */
export function Caps({ action }: { action: Action }) {
  const dir = useDir();
  return (
    <>
      {capsFor(action, dir).map((c) => (
        <Kbd key={c}>{c}</Kbd>
      ))}
    </>
  );
}

/**
 * F: the whole site in full screen, or back (Esc also leaves, as the browser does). The new state is said aloud,
 * since nothing on the page itself changes for a screen reader.
 */
function toggleFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else root.requestFullscreen?.().catch(() => {});
}

/** The sheet listing every shortcut: "?" opens it, Escape, "?" again or a close button closes it. */
export function ShortcutsHelp() {
  const t = useT();
  const [open, setOpen] = useState(false);

  useShortcuts({ help: () => setOpen(true), fullscreen: toggleFullscreen });
  const said = useEffectEvent(() =>
    announce(t(document.fullscreenElement ? "keys.fullscreenOn" : "keys.fullscreenOff")),
  );
  useEffect(() => {
    const say = () => said();
    document.addEventListener("fullscreenchange", say);
    return () => document.removeEventListener("fullscreenchange", say);
  }, []);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("nb:shortcuts", show);
    return () => window.removeEventListener("nb:shortcuts", show);
  }, []);

  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <Dialog
      title={t("keys.title")}
      icon="keys"
      list
      closeKey="?"
      onClose={close}
      actions={
        <button type="button" className="nb-btn nb-btn-quiet" onClick={close}>
          <Kbd>Esc</Kbd> {t("keys.close")}
        </button>
      }
    >
      <p className="nb-muted nb-m0">{t("keys.direction")}</p>
      {SHORTCUT_GROUPS.map((g) => (
        <section key={g.title} className="nb-stack" aria-label={t(g.title)}>
          <h3 className="nb-keygroup">{t(g.title)}</h3>
          <ul className="nb-keylist">
            {g.rows.map((r) => (
              <li key={r.label}>
                <span>{t(r.label)}</span>
                <span className="nb-keycaps">
                  {r.actions.map((a) => (
                    <Caps key={a} action={a} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Dialog>
  );
}
