import { describe, expect, it } from "vitest";
import config from "../.storybook/main";

const files = import.meta.glob("../public/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("PLT-41 previews stay out of search results", () => {
  it("publishes the public folder at the site root", () => {
    expect(config.staticDirs).toContainEqual({ from: "../public", to: "/" });
  });

  it("sends noindex, nofollow on every path", () => {
    expect(files["../public/_headers"]).toBe("/*\n  X-Robots-Tag: noindex, nofollow\n");
  });

  it("disallows all crawlers", () => {
    expect(files["../public/robots.txt"]).toBe("User-agent: *\nDisallow: /\n");
  });
});
