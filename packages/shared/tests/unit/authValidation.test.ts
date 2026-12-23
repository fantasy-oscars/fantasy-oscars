import { describe, expect, it } from "vitest";
import { validateEmail } from "../../src/auth/validation.js";

const invalid = (email: string) =>
  validateEmail(email).some((issue) => issue.code === "INVALID_FORMAT");

describe("validateEmail shape check", () => {
  it.each(["a@b.co", "first.last@mail.example.com", "a@b..c", "a@.b.c"])(
    "accepts %s",
    (email) => {
      expect(invalid(email)).toBe(false);
    }
  );

  it.each([
    "plainaddress",
    "@b.co",
    "a@b",
    "a@b.",
    "a@.b",
    "a@.b.",
    "a@@b.co",
    "a@b@c.co",
    "a b@c.co",
    "a@b .co"
  ])("rejects %s", (email) => {
    expect(invalid(email)).toBe(true);
  });

  it("rejects a long hostile string quickly", () => {
    const hostile = "!@!.".repeat(50_000);
    const started = Date.now();
    expect(invalid(hostile)).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });
});
