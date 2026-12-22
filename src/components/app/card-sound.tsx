"use client";

import { useEffect, useSyncExternalStore } from "react";

import { useMe } from "@/components/app/account";
import { useT } from "@/components/app/app-data";
import { useDir } from "@/components/app/keys";
import { Icon } from "@/components/book/icon";
import { ariaKeys } from "@/modules/keyboard/keys";
import { useClassSettings } from "@/modules/settings/class-store";
import { CARD_SOUND_KEY } from "@/modules/settings/shared";

/**
 * The recorded sound of a card: one clip at a time, played only when pressed. It never touches grading, points or the
 * speed timer. The clip is one shared <audio>, so a second press (or another card's) stops the first.
 */
type Clip = { url: string | null; state: "idle" | "playing" | "failed" };
const IDLE: Clip = { url: null, state: "idle" };

let clip: Clip = IDLE;
let audio: HTMLAudioElement | null = null;
/** Counts presses, so what a stopped or replaced clip reports later is ignored. */
let turn = 0;
/** Failed loads of an address: the next press asks for it anew, past a "not found" the browser may have kept. */
const failures = new Map<string, number>();
const listeners = new Set<() => void>();

const set = (next: Clip) => {
  clip = next;
  listeners.forEach((l) => l());
};
const fail = (url: string) => {
  failures.set(url, (failures.get(url) ?? 0) + 1);
  set({ url, state: "failed" });
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  audio.addEventListener("ended", () => clip.state === "playing" && set(IDLE));
  audio.addEventListener("error", () => {
    if (audio?.getAttribute("src") && clip.state === "playing" && clip.url) fail(clip.url);
  });
  // Paused from outside (a phone call, headphones pulled out, a media key): the button goes back to Listen.
  audio.addEventListener("pause", () => {
    if (clip.state === "playing" && audio?.paused && !audio.ended) stopCardSound();
  });
  // Another recording starting (the learner's own take, in a recorded homework) takes over from the model's voice.
  document.addEventListener(
    "play",
    (e) => {
      if (e.target !== audio && clip.state === "playing") stopCardSound();
    },
    true,
  );
  return audio;
}

/** Stops the clip (and, with `url`, only if it is that card's), and forgets a failure. */
export function stopCardSound(url?: string) {
  if (url !== undefined && clip.url !== url) return;
  turn++;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if (clip !== IDLE) set(IDLE);
}

/** Plays a card's recording, or stops it when it is the one playing. A failed load leaves the next press free to try again. */
export function toggleCardSound(url: string) {
  if (clip.url === url && clip.state === "playing") return stopCardSound();
  stopCardSound();
  const mine = ++turn;
  const a = element();
  // Whatever else is playing on the page (a recording of the learner's) stops first.
  document.querySelectorAll("audio").forEach((x) => x !== a && x.pause());
  const tries = failures.get(url);
  a.src = tries ? `${url}&r=${tries}` : url;
  set({ url, state: "playing" });
  a.play().catch((e: unknown) => {
    // A press that was cancelled while loading is not a failure.
    if (mine === turn && clip.state === "playing" && (e as DOMException)?.name !== "AbortError") fail(url);
  });
}

/** One card's recording as a button sees it. The sound stops when the card changes or the button goes away. */
function useClip(url: string) {
  const now = useSyncExternalStore(
    subscribe,
    () => clip,
    () => IDLE,
  );
  useEffect(() => () => stopCardSound(url), [url]);
  const mine = now.url === url;
  return { playing: mine && now.state === "playing", failed: mine && now.state === "failed" };
}

/**
 * Whether this screen may offer the recorded sound. A homework link decides by its own flag (the teacher's choice for
 * that learner, whoever opens it, so a teacher sees what the learner sees). Elsewhere: staff always, including when
 * reading with a picked student; a signed-in learner only if their teacher turned it on; a guest, or anyone with no
 * teacher, never. The setting is read from the class settings alone, never the device's own (nobody may set it there).
 */
export function useCardSoundAllowed(homework: boolean) {
  const { me } = useMe();
  const cls = useClassSettings();
  if (homework) return true;
  if (!me?.viewer) return false;
  return me.viewer.staff || cls[CARD_SOUND_KEY] === true;
}

/**
 * The Listen button on a card: shown only for a card that has a recording (no `url`, no button, nothing said). It
 * sits in the card's lower corner and says its state in its name. A failed load is said in a short line beside it.
 */
export function CardListen({ url, disabled = false }: { url: string; disabled?: boolean }) {
  const t = useT();
  const dir = useDir();
  const { playing, failed } = useClip(url);
  useEffect(() => {
    if (disabled) stopCardSound(url);
  }, [disabled, url]);
  const label = t(playing ? "cardSound.stop" : "cardSound.listen");
  return (
    <span className="nb-bigcard-listen">
      <button
        type="button"
        className="nb-listen nb-tr-press"
        aria-label={label}
        title={label}
        aria-keyshortcuts={ariaKeys("cards.listen", dir)}
        disabled={disabled}
        // The card keeps the keyboard focus, so Enter and space still grade it after a tap, as with the arrows.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => toggleCardSound(url)}
      >
        <Icon name={playing ? "stop" : "play"} size={24} />
        <span className="nb-listen-label">{label}</span>
      </button>
      <span className="nb-listen-note" role="status">
        {failed ? t("cardSound.failed") : ""}
      </span>
    </span>
  );
}
