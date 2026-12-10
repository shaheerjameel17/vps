// One stylesheet, imported by the consumer (Linear PLT-87, audit A-05).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = join(import.meta.dirname, "../src");
const files = readdirSync(source, { recursive: true, encoding: "utf8" });

const imported = [
  ...readFileSync(join(source, "styles.css"), "utf8").matchAll(/^@import "\.\/(.+)";$/gm),
].map((match) => match[1] ?? "");

describe("PLT-87 one stylesheet", () => {
  it("lists every stylesheet of the package exactly once", () => {
    const sheets = files.filter((file) => file.endsWith(".css") && file !== "styles.css");
    expect([...imported].sort()).toEqual(sheets.sort());
  });

  it("starts with the tokens", () => {
    expect(imported[0]).toBe("tokens/generated/tokens.css");
  });

  it("is the only way CSS reaches a consumer: no module imports it", () => {
    const importing = files
      .filter((file) => /\.tsx?$/.test(file))
      .filter((file) =>
        /^\s*import\b[^;]*\.css["']/m.test(readFileSync(join(source, file), "utf8")),
      );
    expect(importing).toEqual([]);
  });
});
