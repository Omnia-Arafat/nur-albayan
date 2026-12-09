import { useState } from "react";

/**
 * Whether the last move went back (a lower index), for nb-anim-turn's data-back: the next card slides in
 * from the side the reading goes to, the previous one from the other side.
 */
export function useTurnBack(index: number) {
  const [last, setLast] = useState(index);
  const [back, setBack] = useState(false);
  if (last !== index) {
    setLast(index);
    setBack(index < last);
  }
  return back;
}
