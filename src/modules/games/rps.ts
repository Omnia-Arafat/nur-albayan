/** Rock, paper, scissors: rock blunts scissors, scissors cut paper, paper wraps rock. */
export const HANDS = ["rock", "paper", "scissors"] as const;
export type Hand = (typeof HANDS)[number];
export type Outcome = "win" | "lose" | "draw";

const BEATS: Record<Hand, Hand> = { rock: "scissors", scissors: "paper", paper: "rock" };

/** True when `a` beats `b`. */
export const beats = (a: Hand, b: Hand) => BEATS[a] === b;

/** How a round ends for the first player. */
export const outcome = (me: Hand, them: Hand): Outcome => (me === them ? "draw" : beats(me, them) ? "win" : "lose");

/** The computer's hand: any of the three, by chance. */
export const randomHand = (): Hand => HANDS[Math.floor(Math.random() * HANDS.length)];
