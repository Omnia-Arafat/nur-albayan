/**
 * The keyboard shortcuts, by action. Page turning follows the reading direction: in a right-to-left
 * language the left arrow turns forward (the next page lies to the left, as in the printed book), in a
 * left-to-right one the right arrow does. Labels live in ui_messages (keys.*); only key names live here.
 */
export type Action =
  | "book.next"
  | "book.prev"
  | "book.first"
  | "book.last"
  | "book.nextUnit"
  | "book.prevUnit"
  | "book.goto"
  | "book.open"
  | "cards.right"
  | "cards.again"
  | "cards.back"
  | "cards.listen"
  | "grade.right"
  | "grade.wrong"
  | "rps.rock"
  | "rps.paper"
  | "rps.scissors"
  | "praise"
  | "fullscreen"
  | "help";

export type Dir = "rtl" | "ltr";

const FIXED: Record<Exclude<Action, "book.next" | "book.prev">, string[]> = {
  "book.first": ["Home"],
  "book.last": ["End"],
  "book.nextUnit": ["PageDown"],
  "book.prevUnit": ["PageUp"],
  "book.goto": ["g", "G"],
  "book.open": ["Enter"],
  // Enter or space marks a right read and moves on, so a teacher can keep a hand on the keyboard.
  "cards.right": ["Enter", " ", "1"],
  "cards.again": ["Backspace", "2"],
  "cards.back": ["Escape"],
  // Q plays or stops a card's recorded sound, where the card has one. Not a teaching tool's letter either.
  "cards.listen": ["q", "Q"],
  // Everywhere else a teacher marks a read (the games, the question before a move, the placement test): 1 and 2,
  // the same keys as on the cards, so a teacher sharing the screen keeps one habit.
  "grade.right": ["1"],
  "grade.wrong": ["2"],
  // Rock, paper, scissors: three keys side by side that no other shortcut uses (also on a number pad).
  "rps.rock": ["7"],
  "rps.paper": ["8"],
  "rps.scissors": ["9"],
  // B opens the teacher's Reward menu, F puts the whole site in full screen and back (Esc leaves it too, as the
  // browser does). Neither letter is a teaching tool's (v p h a r o t l c s m e), nor is Q.
  praise: ["b", "B"],
  fullscreen: ["f", "F"],
  help: ["?"],
};

/**
 * Letter shortcuts also answer to their key's place on the keyboard (KeyboardEvent.code), so they work while
 * the keyboard is switched to Arabic, where the same key types another letter.
 */
const CODE: Partial<Record<Action, string>> = {
  "book.goto": "KeyG",
  "cards.listen": "KeyQ",
  praise: "KeyB",
  fullscreen: "KeyF",
};

/** The keys (KeyboardEvent.key values) that trigger an action in a reading direction. */
export function keysFor(action: Action, dir: Dir): string[] {
  const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
  const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
  if (action === "book.next") return [forward];
  if (action === "book.prev") return [back];
  return FIXED[action];
}

/** How a key is printed on its key cap. */
const CAP: Record<string, string> = {
  ArrowLeft: "←",
  ArrowRight: "→",
  PageDown: "PgDn",
  PageUp: "PgUp",
  Escape: "Esc",
  " ": "Space",
  Backspace: "⌫",
  g: "G",
  b: "B",
  f: "F",
  q: "Q",
};

export const capOf = (key: string) => CAP[key] ?? key;

/** The caps to show for an action (one per distinct key, so G is not listed twice). */
export const capsFor = (action: Action, dir: Dir) => [...new Set(keysFor(action, dir).map(capOf))];

/** aria-keyshortcuts value for a control that does the same as an action. */
export const ariaKeys = (action: Action, dir: Dir) => keysFor(action, dir)[0];

/** The action a key press stands for, among the ones a screen listens to; modifier chords are left to the browser. */
export function actionOf(
  e: { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean },
  dir: Dir,
  listening: Action[],
): Action | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  return listening.find((a) => keysFor(a, dir).includes(e.key) || (e.code && CODE[a] === e.code)) ?? null;
}

/** Keys that controls handle themselves while they have focus (typing, choosing, pressing). */
export function ownsKey(target: EventTarget | null, key: string): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  if (el.isContentEditable || el.closest("input, textarea, select, [role='listbox'], [role='menu']")) return true;
  // A guided tour's card and its resume button keep their keys.
  if (el.closest(".nb-tour, .nb-tour-resume")) return true;
  // Enter and space press the focused button or link; leave them to it.
  if ((key === "Enter" || key === " ") && el.closest("button, a, [role='button'], [role='switch']")) return true;
  return false;
}

/** The shortcut list on the help sheet: groups of rows, each a label key and the actions it shows. */
export const SHORTCUT_GROUPS: { title: string; rows: { label: string; actions: Action[] }[] }[] = [
  {
    title: "keys.group.book",
    rows: [
      { label: "keys.next", actions: ["book.next"] },
      { label: "keys.prev", actions: ["book.prev"] },
      { label: "keys.firstLast", actions: ["book.first", "book.last"] },
      { label: "keys.units", actions: ["book.nextUnit", "book.prevUnit"] },
      { label: "keys.goto", actions: ["book.goto"] },
      { label: "keys.open", actions: ["book.open"] },
    ],
  },
  {
    title: "keys.group.cards",
    rows: [
      { label: "keys.right", actions: ["cards.right"] },
      { label: "keys.again", actions: ["cards.again"] },
      { label: "keys.back", actions: ["cards.back"] },
      { label: "keys.listen", actions: ["cards.listen"] },
    ],
  },
  {
    title: "keys.group.everywhere",
    rows: [
      { label: "keys.gradeRight", actions: ["grade.right"] },
      { label: "keys.gradeWrong", actions: ["grade.wrong"] },
      { label: "keys.rps", actions: ["rps.rock", "rps.paper", "rps.scissors"] },
      { label: "keys.praise", actions: ["praise"] },
      { label: "keys.fullscreen", actions: ["fullscreen"] },
      { label: "keys.help", actions: ["help"] },
    ],
  },
];
