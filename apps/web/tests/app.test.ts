import { describe, expect, it } from "vitest";
import { deviceName } from "../src/account/deviceName";
import { safeAddress, signInAddress } from "../src/navigation";
import { reservedLetters, routeTree } from "../src/router";

type AnyRoute = { options: { path?: string }; children?: AnyRoute[] };
const pathsOf = ({ options, children = [] }: AnyRoute): string[] => [
  ...(options.path ? [options.path] : []),
  ...Object.values(children).flatMap(pathsOf),
];

describe("addresses", () => {
  it("ADR-011 uses one-letter addresses for objects only, and keeps the unbuilt ones free", () => {
    const letters = pathsOf(routeTree as unknown as AnyRoute)
      .map((path) => path.split("/").find(Boolean) ?? "")
      .filter((segment) => /^[a-z]$/.test(segment));
    expect(new Set(letters)).toEqual(new Set(["c", "p", "t", "k", "m"]));
    for (const letter of letters) expect(reservedLetters).not.toContain(letter);
  });

  it("returns after sign-in to a page of this app only", () => {
    const origin = "https://app.example.com";
    expect(safeAddress("/settings/members?a=1", origin)).toBe("/settings/members?a=1");
    for (const elsewhere of [
      "https://example.org/",
      "//example.org/",
      "/\\example.org",
      "/\t/example.org",
      "javascript:alert(1)",
      undefined,
      ["/a"],
    ]) {
      expect(safeAddress(elsewhere, origin)).toBe("/");
    }
  });

  it("remembers where a signed-out person was", () => {
    expect(signInAddress({ pathname: "/", search: "" })).toBe("/sign-in");
    expect(signInAddress({ pathname: "/m/abc", search: "?a=1" })).toBe(
      "/sign-in?next=%2Fm%2Fabc%3Fa%3D1",
    );
  });
});

it("names a session's device", () => {
  expect(
    deviceName(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    ),
  ).toBe("Chrome on Mac");
  expect(deviceName(null)).toBe("Unknown browser");
});
