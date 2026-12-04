"use client";

import { cssVar } from "@/modules/theme/css";

/** Confetti colours: the stronger outline of each pill palette, so a theme recolours them too. */
const COLOURS = ["yellow", "sky", "pink", "green", "lavender", "peach", "rose", "mint"].map(
  (p) => `var(${cssVar(`color.pill.${p}.line`)})`,
);

/** A small repeatable pseudo-random sequence, so a burst looks the same on every render. */
function rng(seed: number) {
  let x = (seed * 2654435761) % 4294967296;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

/**
 * A burst of confetti over the screen after a right answer (big at the end of a lesson).
 * Change `burst` to fire again. Hidden with reduced motion or "less motion" (see book.css).
 */
export function Celebrate({ burst, big = false }: { burst: number; big?: boolean }) {
  const r = rng(burst + 1);
  const pieces = Array.from({ length: big ? 70 : 34 }, (_, n) => {
    const angle = r() * Math.PI * 2;
    const reach = (big ? 30 : 20) + r() * (big ? 40 : 26);
    return {
      n,
      style: {
        "--dx": `${Math.cos(angle) * reach}vw`,
        "--up": `${-12 - r() * 22}vh`,
        "--dy": `${18 + r() * 40}vh`,
        "--rot": `${(r() - 0.5) * 900}deg`,
        background: COLOURS[n % COLOURS.length],
        width: `${8 + r() * 8}px`,
        height: `${10 + r() * 10}px`,
        borderRadius: n % 3 === 0 ? "50%" : "3px",
        animationDelay: `${r() * (big ? 260 : 120)}ms`,
      } as React.CSSProperties,
    };
  });
  return (
    <div key={burst} className="nb-confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span key={p.n} className="nb-confetti-bit nb-anim-confetti" style={p.style} />
      ))}
    </div>
  );
}
