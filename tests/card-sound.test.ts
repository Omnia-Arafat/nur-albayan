import { beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for the browser's <audio>, whose events the test sends itself. */
class FakeAudio {
  static last: FakeAudio;
  on = new Map<string, () => void>();
  src = "";
  paused = true;
  ended = false;
  preload = "";
  reject: (e: unknown) => void = () => {};
  constructor() {
    FakeAudio.last = this;
  }
  addEventListener(type: string, f: () => void) {
    this.on.set(type, f);
  }
  getAttribute() {
    return this.src || null;
  }
  removeAttribute() {
    this.src = "";
  }
  load() {}
  pause() {
    this.paused = true;
  }
  play() {
    this.paused = false;
    return new Promise<void>((_, reject) => (this.reject = reject));
  }
}

const URL_A = "/card-audio/p010-r01-i1.mp3?v=aaaa1111";
const later = () => new Promise((r) => setTimeout(r));
let sound: typeof import("@/components/app/card-sound");

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("document", { addEventListener: () => {}, querySelectorAll: () => [] });
  sound = await import("@/components/app/card-sound");
});

describe("the card's sound", () => {
  it("plays on a press and stops on the next", () => {
    sound.toggleCardSound(URL_A);
    expect(FakeAudio.last.src).toBe(URL_A);
    expect(FakeAudio.last.paused).toBe(false);
    sound.toggleCardSound(URL_A);
    expect(FakeAudio.last.paused).toBe(true);
    expect(FakeAudio.last.src).toBe("");
  });

  it("asks for a new address after a failed load, once for each failure", async () => {
    sound.toggleCardSound(URL_A);
    FakeAudio.last.on.get("error")!();
    FakeAudio.last.reject(new Error("NotSupportedError"));
    await later();
    sound.toggleCardSound(URL_A);
    expect(FakeAudio.last.src).toBe(`${URL_A}&r=1`);
  });

  it("does not take a press cancelled while loading for a failure", async () => {
    sound.toggleCardSound(URL_A);
    FakeAudio.last.reject(Object.assign(new Error(), { name: "AbortError" }));
    await later();
    sound.stopCardSound();
    sound.toggleCardSound(URL_A);
    expect(FakeAudio.last.src).toBe(URL_A);
  });

  it("goes back to Listen when the device pauses it, so one press plays again", () => {
    sound.toggleCardSound(URL_A);
    FakeAudio.last.paused = true;
    FakeAudio.last.on.get("pause")!();
    sound.toggleCardSound(URL_A);
    expect(FakeAudio.last.paused).toBe(false);
  });
});
