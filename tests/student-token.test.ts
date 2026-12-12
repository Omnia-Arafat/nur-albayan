import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.stubEnv("AUTH_SECRET", "x".repeat(40));

const { readStudentToken, renewedStudentToken, studentToken } = await import("@/modules/auth/student-session");

const id = "00000000-0000-4000-8000-0000000000b1";
const day = 864e5;

describe("student session renewal", () => {
  it("renews a token only once it has under half its life left", () => {
    const t0 = Date.UTC(2026, 0, 1);
    const { value } = studentToken(id, t0);
    expect(renewedStudentToken(value, t0 + 10 * day)).toBeNull();
    const fresh = renewedStudentToken(value, t0 + 20 * day);
    expect(fresh && readStudentToken(fresh.value, t0 + 45 * day)).toBe(id);
    expect(readStudentToken(value, t0 + 45 * day)).toBeNull();
  });

  it("never renews an expired or forged token", () => {
    const t0 = Date.UTC(2026, 0, 1);
    const { value } = studentToken(id, t0);
    expect(renewedStudentToken(value, t0 + 31 * day)).toBeNull();
    expect(renewedStudentToken(value.slice(0, -2) + "zz", t0 + 20 * day)).toBeNull();
    expect(renewedStudentToken(undefined)).toBeNull();
  });
});
