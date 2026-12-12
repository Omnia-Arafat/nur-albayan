import { describe, expect, it } from "vitest";

import { emptyMancala, legalPits, mancalaMove, mancalaResult, sow, sowSteps } from "@/modules/games/mancala";

const total = (b: number[]) => b.reduce((a, n) => a + n, 0);

describe("mancala", () => {
  it("sows one seed a pit and plays again from the store", () => {
    const { b, extra } = sow(emptyMancala(4), "x", 2);
    expect(b.slice(0, 7)).toEqual([4, 4, 0, 5, 5, 5, 1]);
    expect(extra).toBe(true);
  });

  it("skips the other side's store", () => {
    const b = emptyMancala(0);
    b[12] = 3;
    b[8] = 1;
    const r = sow(b, "o", 12);
    expect(r.b[13]).toBe(1);
    expect(r.b[0]).toBe(1);
    expect(r.b[1]).toBe(1);
    b[12] = 0;
    b[5] = 9;
    b[7] = 1;
    const s = sow(b, "x", 5);
    expect(s.b[13]).toBe(0);
    expect(total(s.b)).toBe(11);
  });

  it("takes the facing pit when the last seed lands in an empty pit of one's own", () => {
    const b = emptyMancala(0);
    b[0] = 1;
    b[11] = 5;
    b[9] = 2;
    const r = sow(b, "x", 0);
    expect(r.took).toBe(6);
    expect(r.b[6]).toBe(6);
    expect(r.b[1]).toBe(0);
    expect(r.b[11]).toBe(0);
  });

  it("sweeps the rows when one is empty and names the winner", () => {
    const b = emptyMancala(0);
    b[5] = 1;
    b[8] = 3;
    b[6] = 10;
    const r = sow(b, "x", 5);
    expect(r.b[6]).toBe(11);
    expect(r.b[13]).toBe(3);
    expect(r.extra).toBe(false);
    expect(mancalaResult(r.b)).toEqual({ winner: "x" });
  });

  it("plays whole games with no seed lost", () => {
    for (const level of ["easy", "smart"] as const)
      for (let n = 0; n < 20; n++) {
        let b = emptyMancala(4);
        let p: "x" | "o" = "x";
        while (!mancalaResult(b)) {
          const pits = legalPits(b, p);
          const pit = p === "o" ? mancalaMove(b, level) : pits[Math.floor(Math.random() * pits.length)];
          const r = sow(b, p, pit);
          b = r.b;
          if (!r.extra) p = p === "x" ? "o" : "x";
        }
        expect(total(b)).toBe(48);
      }
  });

  it("smart takes a move that plays again", () => {
    const b = emptyMancala(0);
    b[7] = 9;
    b[10] = 3;
    b[0] = 1;
    expect(mancalaMove(b, "smart")).toBe(10);
  });
});

describe("sowSteps", () => {
  it("empties the pit, then adds one seed at a time, skipping the other store, ending where sow ends", () => {
    const b = emptyMancala(3);
    b[12] = 10;
    const steps = sowSteps(b, "o", 12);
    expect(steps[0].b[12]).toBe(0);
    expect(steps).toHaveLength(11);
    expect(steps.map((s) => s.at)).not.toContain(6);
    expect(steps[steps.length - 1].at).toBe(sow(b, "o", 12).last);
    // Each step after the first adds exactly one seed to the board.
    steps.slice(1).forEach((s, k) => expect(total(s.b)).toBe(total(steps[k].b) + 1));
  });
});
