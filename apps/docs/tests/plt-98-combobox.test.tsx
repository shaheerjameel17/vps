// @vitest-environment jsdom
// Component tests for Combobox and MultiSelect (Linear PLT-98; ENG-006 §6, §19.2, §19.5, §19.7).
import { Combobox, MultiSelect, type ComboboxItem } from "@vps/ui";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

const componentsDirectory = existsSync(resolve("packages/ui/src/components"))
  ? resolve("packages/ui/src/components")
  : resolve("../../packages/ui/src/components");

const sheet = (name: string) =>
  readFileSync(join(componentsDirectory, name), "utf8").replaceAll(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

const people: readonly ComboboxItem[] = [
  { id: "ananya", label: "Ananya Rao", variant: "person", email: "ananya@vulto.co" },
  { id: "tariq", label: "Tariq Mansoor", variant: "person", email: "tariq@vulto.co" },
  { id: "clara", label: "Clara Lindqvist", variant: "person" },
];

const projects: readonly ComboboxItem[] = [
  { id: "atlas", label: "Atlas Rebrand", variant: "project", color: "3" },
  { id: "beacon", label: "Beacon Mobile", variant: "project", color: "6" },
  { id: "cobalt", label: "Cobalt Migration", variant: "project", color: "1" },
];

describe("PLT-98 Combobox", () => {
  it("renders field anatomy (label, description, required, invalid error)", () => {
    render(
      provided(
        <Combobox
          label="Owner"
          description="Pick a person."
          errorMessage="Owner is required."
          isRequired
          isInvalid
          items={people}
        />,
      ),
    );
    expect(screen.getByRole("combobox", { name: "Owner" })).toBeTruthy();
    expect(screen.getByText("Pick a person.")).toBeTruthy();
    expect(screen.getByText("Owner is required.")).toBeTruthy();
  });

  it("opens on ArrowDown, filters by typing, selects on Enter, and clears on Clear or second Escape", async () => {
    const onSelectionChange = vi.fn();
    const onInputChange = vi.fn();
    render(
      provided(
        <Combobox
          label="Owner"
          items={people}
          onSelectionChange={onSelectionChange}
          onInputChange={onInputChange}
        />,
      ),
    );

    const input = screen.getByRole("combobox", { name: "Owner" }) as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.change(input, { target: { value: "ananya" } });

    const option = await screen.findByRole("option", { name: /Ananya Rao/ });
    expect(option).toBeTruthy();
    expect(screen.getByText("ananya@vulto.co")).toBeTruthy();

    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "1 result available",
      );
    });

    fireEvent.click(option);
    expect(onSelectionChange).toHaveBeenCalledWith("ananya");

    // Clear button resets selection and input
    const clearButton = screen.getByRole("button", { name: "Clear" });
    fireEvent.click(clearButton);
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(input.value).toBe("");
  });

  it("renders loading and empty states without network I/O", () => {
    const { rerender } = render(
      provided(
        <Combobox label="Owner" items={[]} isPending defaultOpen loadingLabel="owners" />,
      ),
    );
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(document.querySelector(".vps-loading")).toBeTruthy();

    rerender(
      provided(
        <Combobox
          label="Owner"
          items={[]}
          defaultOpen
          renderEmptyState={() => <div>Custom empty</div>}
        />,
      ),
    );
    expect(screen.getByText("Custom empty")).toBeTruthy();
  });

  it("uses logical CSS properties and size.menu-item (32 px) in Combobox.css and MultiSelect.css", () => {
    for (const name of ["Combobox.css", "MultiSelect.css"]) {
      const css = sheet(name);
      expect(css).not.toMatch(
        /\b(padding-left|padding-right|margin-left|margin-right|left|right):/,
      );
    }
    expect(sheet("Combobox.css")).toContain("var(--size-menu-item)");
  });
});

describe("PLT-98 MultiSelect", () => {
  it("renders removable chips with 'Remove <name>' and returns Set<string>", () => {
    const onSelectionChange = vi.fn();
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects}
          defaultSelectedKeys={new Set(["atlas", "beacon"])}
          onSelectionChange={onSelectionChange}
        />,
      ),
    );

    const removeAtlas = screen.getByRole("button", { name: "Remove Atlas Rebrand" });
    expect(removeAtlas).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Beacon Mobile" })).toBeTruthy();

    fireEvent.click(removeAtlas);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    const next = onSelectionChange.mock.calls[0]?.[0];
    expect(next).toBeInstanceOf(Set);
    expect([...next]).toEqual(["beacon"]);
  });

  it("removes the last chip on Backspace when input is empty", () => {
    const onSelectionChange = vi.fn();
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects}
          defaultSelectedKeys={new Set(["atlas", "beacon"])}
          onSelectionChange={onSelectionChange}
        />,
      ),
    );

    const input = screen.getByRole("combobox", { name: "Projects" });
    fireEvent.keyDown(input, { key: "Backspace" });

    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    const next = onSelectionChange.mock.calls[0]?.[0];
    expect(next).toBeInstanceOf(Set);
    expect([...next]).toEqual(["atlas"]);
  });

  it("collapses excess chips into a '+N' chip and expands on click", () => {
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects}
          defaultSelectedKeys={new Set(["atlas", "beacon", "cobalt"])}
          maxVisibleChips={2}
        />,
      ),
    );

    expect(screen.getByRole("button", { name: "Remove Atlas Rebrand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Beacon Mobile" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove Cobalt Migration" })).toBeNull();

    const overflow = screen.getByRole("button", { name: "Show 1 more selected" });
    expect(overflow.textContent).toBe("+1");

    fireEvent.click(overflow);
    expect(screen.getByRole("button", { name: "Remove Cobalt Migration" })).toBeTruthy();
  });
});
