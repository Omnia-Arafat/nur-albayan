"use client";

import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { clock } from "@/modules/teach/timer";

const SPEEDS = [1, 1.5, 2] as const;
const STEP_S = 10;

/**
 * A recording to hear: play and pause, ten seconds back and forward, and three speeds. A WebM file from Chrome's
 * recorder carries no length, so the browser reports it as endless and cannot seek; the length the site measured
 * (`durationMs`) is shown instead, and a jump to the far end makes the browser read the real length first.
 * `compact` drops the steps and speeds, for a card's short recording.
 */
export function AudioPlayer({
  src,
  durationMs,
  label,
  compact = false,
}: {
  src: string;
  durationMs?: number | null;
  label: string;
  compact?: boolean;
}) {
  const t = useT();
  const el = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [failed, setFailed] = useState(false);
  const [length, setLength] = useState<number | null>(durationMs ? durationMs / 1000 : null);

  useEffect(() => {
    if (el.current) el.current.playbackRate = speed;
  }, [speed]);

  const onMeta = () => {
    const a = el.current;
    if (!a) return;
    if (a.duration === Infinity || Number.isNaN(a.duration)) {
      // Ask for a place far past the end: the browser reads the whole file, then knows its length.
      const back = () => {
        a.removeEventListener("durationchange", back);
        if (Number.isFinite(a.duration)) setLength(a.duration);
        a.currentTime = 0;
      };
      a.addEventListener("durationchange", back);
      a.currentTime = 1e101;
    } else setLength(a.duration);
  };

  const step = (s: number) => {
    const a = el.current;
    if (!a) return;
    const end = length ?? a.duration;
    a.currentTime = Math.min(Math.max(0, a.currentTime + s), Number.isFinite(end) ? end : a.currentTime + s);
  };

  const toggle = () => {
    const a = el.current;
    if (!a) return;
    if (a.paused)
      // Stopped while it was still loading (its own pause, or another sound starting) is not a failure.
      void a.play().catch((e: unknown) => (e as DOMException)?.name !== "AbortError" && setFailed(true));
    else a.pause();
  };

  if (failed)
    return (
      <p className="nb-error nb-m0" role="status">
        {t("record.cannotPlay")}
      </p>
    );
  return (
    <div className="nb-player" role="group" aria-label={label}>
      <audio
        ref={el}
        src={src}
        preload="none"
        onLoadedMetadata={onMeta}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
      />
      {!compact && (
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto nb-player-step"
          aria-label={t("record.back10")}
          title={t("record.back10")}
          onClick={() => step(-STEP_S)}
        >
          <Icon name="back" size={20} /> {t.num(STEP_S)}
        </button>
      )}
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto nb-player-play"
        aria-label={playing ? t("record.pause") : t("record.listen")}
        onClick={toggle}
      >
        <Icon name={playing ? "pause" : "play"} size={22} /> {playing ? t("record.pause") : t("record.listen")}
      </button>
      {!compact && (
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto nb-player-step"
          aria-label={t("record.forward10")}
          title={t("record.forward10")}
          onClick={() => step(STEP_S)}
        >
          {t.num(STEP_S)} <Icon name="forward" size={20} />
        </button>
      )}
      <span className="nb-player-time" dir="ltr">
        {clock(at, t.num)}
        {length ? ` / ${clock(length, t.num)}` : ""}
      </span>
      {!compact && (
        <button
          type="button"
          className="nb-btn nb-btn-quiet nb-w-auto nb-player-speed"
          aria-label={t("record.speed", { n: String(speed) })}
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
        >
          {`${speed}x`}
        </button>
      )}
    </div>
  );
}
