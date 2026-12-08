import { describe, expect, it } from "vitest";
import { moduleName } from "../public";

describe("vps placeholder module", () => {
  it("is reachable through public/", () => {
    expect(moduleName).toBe("vps/placeholder");
  });
});
