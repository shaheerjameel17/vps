// @vitest-environment jsdom
// PLT-90: "Add a component" guide and docs home page link.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AddAComponentPage } from "../src/AddAComponent";
import { HomePage } from "../src/Home";

afterEach(cleanup);

describe("PLT-90 onboarding docs", () => {
  it("renders all ten Add a component sections in order", () => {
    render(<AddAComponentPage />);
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "1. Component file and CSS file naming",
      "2. Tokens only",
      "3. Icon registry",
      "4. Barrel export and public API conventions",
      "5. Docs page and stories",
      "6. Unit tests",
      "7. Story plays",
      "8. Guards that will fail",
      "9. Commands to run before review",
      "10. CHANGELOG Unreleased entry",
    ]);
  });

  it("links the Add a component guide from the docs home page", () => {
    render(<HomePage />);
    const link = screen.getByRole("link", { name: "Add a component" });
    expect(link.getAttribute("href")).toBe(
      "/?path=/story/guides-add-a-component--add-a-component",
    );
  });
});
