"use client";

import { useEffect } from "react";

/**
 * Boxes whose text must stay inside them: the book's word pills, the home page words and game cells.
 * A joined word cannot wrap without breaking its letters apart, so when it is wider than its box on a
 * small screen, its letters are made smaller just enough to fit.
 */
const FIT = ".nb-pill,.nb-word,.nb-fit";
/** Never smaller than this share of the design size, so a word stays readable. A box can lower it with data-fit-min. */
const MIN_SCALE = 0.45;

function fit(el: HTMLElement) {
  el.style.removeProperty("font-size");
  const cs = getComputedStyle(el);
  const room = el.clientWidth - parseFloat(cs.paddingInlineStart) - parseFloat(cs.paddingInlineEnd);
  if (room <= 0) return;
  const range = document.createRange();
  // Only the word as drawn: a pill also holds its text for screen readers, placed out of sight, which would
  // stretch the measure from the word to wherever that copy sits (and shrink the word for nothing).
  range.selectNodeContents(el.querySelector(":scope > .nb-pill-face") ?? el);
  // A box mid-animation is drawn scaled; undo that so the word is measured at its laid-out size.
  const drawn = el.getBoundingClientRect().width;
  const need = range.getBoundingClientRect().width * (drawn > 0 ? el.offsetWidth / drawn : 1);
  const base = parseFloat(cs.fontSize);
  const min = Number(el.dataset.fitMin) || MIN_SCALE;
  if (need > room + 0.5)
    el.style.fontSize = `${Math.max(base * min, Math.floor(((base * room) / need) * 0.97 * 10) / 10)}px`;
  if (el.dataset.fitTall !== undefined) fitTall(el, base * min);
}

/**
 * A text that wraps (a whole verse on a card) fits its box's height too: its letters shrink until its lines
 * fit between the box's top and bottom padding. A box that grows with its text never asks this of it.
 */
function fitTall(el: HTMLElement, floor: number) {
  const box = el.parentElement;
  if (!box) return;
  const bs = getComputedStyle(box);
  const room = box.clientHeight - parseFloat(bs.paddingBlockStart) - parseFloat(bs.paddingBlockEnd);
  if (room <= 0) return;
  let size = parseFloat(getComputedStyle(el).fontSize);
  // Lines rewrap as the letters shrink, so the height is measured again after each step.
  for (let k = 0; k < 8 && el.offsetHeight > room + 1 && size > floor; k++) {
    size = Math.max(floor, Math.floor(size * Math.max(0.6, Math.sqrt(room / el.offsetHeight)) * 0.97 * 10) / 10);
    el.style.fontSize = `${size}px`;
  }
}

/** Watches the page for those boxes and keeps their text fitted as the screen, fonts or content change. */
export function FitText() {
  useEffect(() => {
    const seen = new WeakSet<Element>();
    const resize = new ResizeObserver((entries) => {
      for (const e of entries) {
        const at = e.target as HTMLElement;
        // A box watched for its height hands the change to the text inside it.
        const el = at.matches(FIT) ? at : at.querySelector<HTMLElement>(":scope > [data-fit-tall]");
        if (el) fit(el);
      }
    });
    const scan = (root: ParentNode) => {
      for (const el of root.querySelectorAll<HTMLElement>(FIT)) {
        if (seen.has(el)) continue;
        seen.add(el);
        resize.observe(el);
        if (el.dataset.fitTall !== undefined && el.parentElement) resize.observe(el.parentElement);
      }
    };
    let queued = 0;
    const changes = new MutationObserver((records) => {
      // Text replaced inside a box already watched (a new round in a game) needs a fresh fit too.
      for (const r of records) {
        const box = (r.target instanceof Element ? r.target : r.target.parentElement)?.closest<HTMLElement>(FIT);
        if (box && seen.has(box)) fit(box);
      }
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => scan(document.body));
    });
    scan(document.body);
    changes.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    const refit = () => document.querySelectorAll<HTMLElement>(FIT).forEach(fit);
    void document.fonts?.ready.then(refit);
    return () => {
      resize.disconnect();
      changes.disconnect();
      cancelAnimationFrame(queued);
    };
  }, []);
  return null;
}
