"use client";

import { useEffect, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { pillVars, type Run, Word, spoken } from "@/components/book/word";
import { spellable, syllableWords } from "@/modules/book/syllables";

/** The setting that shows the spell button (the admin for the site, a teacher for their class). */
export const SPELL_SETTING = "lesson.spellButton";
/** How long each syllable stays lit, in milliseconds. */
const STEP_MS = 850;

/**
 * Guided spelling: a "Spell it" button under a card that splits the word into its syllables, lights them one
 * by one in the book's colours, then shows the whole word, so the learner reads it piece by piece and then
 * whole. It costs nothing: the card is still graded as the learner reads it.
 */
export function Spell({ segments, script }: { segments: Run[]; script?: "naskh" | "uthmani" }) {
  const t = useT();
  const on = useSetting<boolean>(SPELL_SETTING, true) !== false;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const words = syllableWords(segments);
  // Each syllable with its place in the spelling order and whether it starts a new word.
  const parts = words.flatMap((w, wi) => w.map((p, k) => ({ p, gap: wi > 0 && k === 0 })));
  const n = parts.length;

  useEffect(() => {
    if (!open || step > n) return;
    const timer = window.setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [open, step, n]);

  if (!on || !spellable(segments)) return null;
  // The lighting is for the eyes; a reader hears the syllables in order, then the whole word.
  const textOf = (runs: Run[]) => spoken(runs);
  const sayAll = () =>
    announce(t("spell.say", { parts: parts.map(({ p }) => textOf(p)).join(t("a11y.sep")), word: textOf(segments) }));
  const font = script === "uthmani" ? "var(--nb-font-quran)" : undefined;

  return (
    <div className="nb-spell-box">
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto nb-spell-btn"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpen(!open);
          setStep(open ? 0 : 1);
          if (!open) sayAll();
        }}
      >
        <Icon name="spell" size={22} /> {t(open ? "spell.hide" : "spell.show")}
      </button>
      {open && (
        <div className="nb-spell" role="group" aria-label={t("spell.title")} style={{ fontFamily: font }}>
          <ol className="nb-spell-parts nb-plain" dir="rtl" aria-label={t("spell.title")}>
            {parts.map(({ p, gap }, i) => (
              <li
                key={i}
                className={`nb-spell-part${gap ? " nb-spell-gap" : ""}`}
                data-state={i + 1 === step ? "now" : i + 1 < step ? "done" : "wait"}
                aria-current={i + 1 === step ? "step" : undefined}
                style={pillVars(i % 2 ? "sky" : "peach")}
              >
                <Word segments={p} script={script} />
              </li>
            ))}
          </ol>
          <div
            className="nb-spell-whole"
            data-state={step > n ? "now" : "wait"}
            dir="rtl"
            style={pillVars("lime")}
            aria-hidden="true"
          >
            <Word segments={segments} script={script} />
          </div>
          <button
            type="button"
            className="nb-chip-btn nb-tr-press"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setStep(1);
              sayAll();
            }}
          >
            <Icon name="review" size={18} /> {t("spell.again")}
          </button>
        </div>
      )}
    </div>
  );
}
