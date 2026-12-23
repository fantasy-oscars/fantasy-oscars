import { describe, expect, it } from "vitest";
import { escapeLike } from "../../../src/domain/search.js";

describe("escapeLike", () => {
  it("escapes the LIKE wildcards", () => {
    expect(escapeLike("100%_sure")).toBe("100\\%\\_sure");
  });

  it("escapes the escape character itself so it cannot swallow the next character", () => {
    expect(escapeLike("a\\")).toBe("a\\\\");
    expect(escapeLike("\\%")).toBe("\\\\\\%");
  });

  it("leaves other text alone", () => {
    expect(escapeLike("Amélie")).toBe("Amélie");
  });
});
