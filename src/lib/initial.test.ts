import { describe, expect, it } from "vitest";

import { initialOf } from "./initial";

describe("initialOf", () => {
  it("takes the name's own first letter", () => {
    expect(initialOf("مريم")).toBe("م");
    expect(initialOf("أ. هدى")).toBe("ه");
    expect(initialOf("د. سالم أحمد")).toBe("س");
    expect(initialOf("المشرف")).toBe("م");
    expect(initialOf("الياس")).toBe("ي");
    expect(initialOf("آل")).toBe("آ");
    expect(initialOf("Mr. Adam")).toBe("A");
    expect(initialOf("  ")).toBe("");
  });
});
