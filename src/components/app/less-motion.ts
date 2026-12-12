/** True when the page should not animate: the device asks for less motion, or the reader chose it in settings. */
export function lessMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.motion === "less") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
