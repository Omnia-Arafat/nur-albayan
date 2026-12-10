import { describe, expect, it } from "vitest";

import { fromBrowser } from "@/modules/i18n/browser";

const site = [{ code: "ar" }, { code: "en" }];

describe("fromBrowser", () => {
  it("takes the first language the site has, by weight", () => {
    expect(fromBrowser("fr-FR,en-GB;q=0.8,ar;q=0.5", site)).toBe("en");
    expect(fromBrowser("de;q=0.9,ar-EG;q=0.95", site)).toBe("ar");
  });
  it("gives nothing when no language matches or the header is empty", () => {
    expect(fromBrowser("fr,de", site)).toBeUndefined();
    expect(fromBrowser("", site)).toBeUndefined();
    expect(fromBrowser("en;q=0", site)).toBeUndefined();
  });
});
