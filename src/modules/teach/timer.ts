/** The class timer's settings: whether it shows at all, and its ready-made times (in seconds). */
export const TIMER_ENABLED = "timer.enabled";
export const TIMER_PRESETS = "timer.presets";
/** The longest time a timer can be set to: 99:59. */
export const TIMER_MAX = 99 * 60 + 59;

export type TimerView = {
  /** True when the timer shows for this person: staff, and switched on by the site and by them. */
  enabled: boolean;
  /** The ready-made times: this person's own when they set them, else the site's. */
  presets: number[];
  /** False when the admin has switched the timer off for the whole site. */
  siteEnabled: boolean;
  /** This person's own choices, as settings rows for the settings controls. */
  mine: { key: string; type: string; group: string; value: unknown }[];
};

/** 300 → "5:00", 45 → "0:45". */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;
