import { describe, expect, it } from "vitest";
import { moduleName } from "../public";

describe("platform placeholder module", () => {
  it("is reachable through public/", () => {
    expect(moduleName).toBe("platform/placeholder");
  });
});
