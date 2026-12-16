"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AUDIO_BITS, AUDIO_TYPES } from "@/modules/homework/shared";

/** A finished recording, kept in memory until it is sent. */
export type Take = { blob: Blob; mime: string; durationMs: number; url: string };

/**
 * Why recording cannot start: the microphone refused ("denied"), none found ("nomic"), a browser that cannot record
 * ("unsupported"), an app's built-in browser that keeps the microphone from the page ("inapp"), or anything else.
 */
export type RecorderError = "denied" | "nomic" | "unsupported" | "inapp" | "failed";

/** The formats asked of the recorder, the best first: WebM/Opus (Chrome, Android, Firefox), MP4 (Safari, iPhone). */
const CANDIDATES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];

/** The built-in browsers of apps the homework link is shared through, which often keep the microphone away. */
export const inAppBrowser = () =>
  typeof navigator !== "undefined" && /FBAN|FBAV|Instagram|Line\/|; wv\)|WhatsApp|Snapchat|TikTok/i.test(navigator.userAgent);

const baseType = (mime: string) => mime.split(";")[0].trim();

function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  return CANDIDATES.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? "";
}

/**
 * Records from the microphone up to `maxMs`, then stops by itself. The elapsed time is shown while recording; the
 * finished take can be heard (its `url`), kept, or dropped to record again. The microphone is released as soon as
 * a take ends.
 */
export function useRecorder(maxMs: number) {
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
  const [error, setError] = useState<RecorderError | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const drop = useCallback(() => {
    setTake((t) => {
      if (t) URL.revokeObjectURL(t.url);
      return null;
    });
    setElapsed(0);
  }, []);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices?.getUserMedia) {
      setError(inAppBrowser() ? "inapp" : "unsupported");
      return;
    }
    setState("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      setState("idle");
      setError(
        name === "NotAllowedError" || name === "SecurityError"
          ? inAppBrowser()
            ? "inapp"
            : "denied"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "nomic"
            : "failed",
      );
      return;
    }
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: AUDIO_BITS });
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setState("idle");
      setError("unsupported");
      return;
    }
    const type = baseType(r.mimeType || mime || "");
    if (!(AUDIO_TYPES as readonly string[]).includes(type)) {
      stream.getTracks().forEach((t) => t.stop());
      setState("idle");
      setError("unsupported");
      return;
    }
    const chunks: Blob[] = [];
    const began = performance.now();
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      if (timer.current) clearInterval(timer.current);
      stream.getTracks().forEach((t) => t.stop());
      const durationMs = Math.min(maxMs, Math.round(performance.now() - began));
      const blob = new Blob(chunks, { type });
      rec.current = null;
      setState("idle");
      setElapsed(durationMs);
      if (blob.size) setTake({ blob, mime: type, durationMs, url: URL.createObjectURL(blob) });
      else setError("failed");
    };
    rec.current = r;
    drop();
    r.start(1000);
    setState("recording");
    timer.current = setInterval(() => {
      const ms = performance.now() - began;
      setElapsed(Math.min(ms, maxMs));
      if (ms >= maxMs) r.stop();
    }, 200);
  }, [maxMs, drop]);

  // Leaving the screen stops the microphone.
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    },
    [],
  );

  return { state, error, elapsed, take, start, stop, drop };
}

/** mm:ss, for the recording clock and the player. */
export const clockOf = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
