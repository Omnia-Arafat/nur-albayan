import { describe, expect, it } from "vitest";

import { outcome } from "@/modules/games/rps";

describe("rock, paper, scissors", () => {
  it("rock beats scissors, scissors beat paper, paper beats rock", () => {
    expect(outcome("rock", "scissors")).toBe("win");
    expect(outcome("scissors", "paper")).toBe("win");
    expect(outcome("paper", "rock")).toBe("win");
    expect(outcome("scissors", "rock")).toBe("lose");
    expect(outcome("paper", "paper")).toBe("draw");
  });
});
