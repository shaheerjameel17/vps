// @vitest-environment jsdom
// Unit and component tests for PLT-103 (audit A-03, A-21): Combobox & MultiSelect async
// controlled-items mode, selected-chip resolution, roving chip keyboard model, live
// announcements, and maxSelections.
import { Combobox, MultiSelect, type ComboboxItem } from "@vps/ui";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const people: readonly ComboboxItem[] = [
  { id: "ananya", label: "Ananya Rao", variant: "person", email: "ananya@vulto.co" },
  { id: "tariq", label: "Tariq Mansoor", variant: "person", email: "tariq@vulto.co" },
  { id: "clara", label: "Clara Lindqvist", variant: "person", email: "clara@vulto.co" },
];

const projects: readonly ComboboxItem[] = [
  { id: "atlas", label: "Atlas Rebrand", variant: "project", color: "3" },
  { id: "beacon", label: "Beacon Mobile App", variant: "project", color: "6" },
  { id: "cobalt", label: "Cobalt Migration", variant: "project", color: "1" },
];

describe("PLT-103 Combobox async controlled-items mode (A-03)", () => {
  it("skips client filtering when inputValue is controlled so server results render as given", async () => {
    function ControlledCombobox() {
      const [inputValue, setInputValue] = useState("ops");
      return (
        <Combobox
          label="Owner"
          items={people.filter((p) => p.id === "ananya" || p.id === "clara")}
          inputValue={inputValue}
          onInputChange={setInputValue}
          defaultOpen
        />
      );
    }

    render(provided(<ControlledCombobox />));
    const input = screen.getByRole("combobox", { name: "Owner" });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    // Neither "Ananya Rao" nor "Clara Lindqvist" contains "ops", yet both must be shown.
    expect(await screen.findByRole("option", { name: /Ananya Rao/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Clara Lindqvist/ })).toBeTruthy();
    expect(screen.queryByText("No results")).toBeNull();
  });

  it("announces Loading <loadingLabel> while isPending and never flashes No results", async () => {
    render(
      provided(
        <Combobox
          label="Owner"
          items={[]}
          inputValue="ops"
          onInputChange={() => {}}
          isPending
          loadingLabel="people"
          defaultOpen
        />,
      ),
    );

    expect(document.querySelector(".vps-loading")).toBeTruthy();
    expect(screen.queryByText("No results")).toBeNull();
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Loading people",
      );
    });
  });
});

describe("PLT-103 MultiSelect async & chip resolution (A-03)", () => {
  it("keeps selected chips when async search narrows items and skips double filtering", async () => {
    function AsyncMulti() {
      const [inputValue, setInputValue] = useState("");
      const [items, setItems] = useState<readonly ComboboxItem[]>(projects);
      const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set(["atlas"]));
      return (
        <MultiSelect
          label="Projects"
          items={items}
          inputValue={inputValue}
          onInputChange={(next) => {
            setInputValue(next);
            if (next === "northstar") {
              setItems(projects.filter((p) => p.id === "beacon"));
            }
          }}
          selectedKeys={selectedKeys}
          onSelectionChange={setSelectedKeys}
          defaultOpen
        />
      );
    }

    render(provided(<AsyncMulti />));
    const input = screen.getByRole("combobox", { name: "Projects" });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.change(input, { target: { value: "northstar" } });

    // Server returns Beacon for "northstar" (not in label), so no client filter hides it.
    expect(await screen.findByRole("option", { name: /Beacon Mobile App/ })).toBeTruthy();
    // Atlas is no longer in `items`, yet its chip remains (close popover so aria-hidden clears).
    expect(document.querySelector('[data-chip-id="atlas"]')).toBeTruthy();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Remove Atlas Rebrand" })).toBeTruthy();
  });

  it("resolves pre-selected keys missing from current items via getItem and falls back to key", () => {
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects.filter((p) => p.id === "beacon")}
          selectedKeys={new Set(["atlas", "beacon", "unknown-id"])}
          getItem={(key) => projects.find((item) => item.id === key)}
        />,
      ),
    );

    expect(screen.getByRole("button", { name: "Remove Atlas Rebrand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Beacon Mobile App" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove unknown-id" })).toBeTruthy();
  });

  it("keeps selected chip labels after the item list changes (PLT-124 B-13)", () => {
    const selected = new Set(["atlas", "cobalt"]);
    const { rerender } = render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects.filter((p) => p.id !== "beacon")}
          selectedKeys={selected}
        />,
      ),
    );

    expect(screen.getByRole("button", { name: "Remove Atlas Rebrand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Cobalt Migration" })).toBeTruthy();

    // Replace items with a disjoint list: previously selected chips must keep their labels.
    rerender(
      provided(
        <MultiSelect
          label="Projects"
          items={projects.filter((p) => p.id === "beacon")}
          selectedKeys={selected}
        />,
      ),
    );

    expect(screen.getByRole("button", { name: "Remove Atlas Rebrand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Cobalt Migration" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove atlas" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove cobalt" })).toBeNull();
  });
});

describe("PLT-103 MultiSelect chip keyboard model, announcements, and maxSelections (A-21)", () => {
  it("uses one roving Tab stop, navigates with Left/Right, and restores focus on Delete/Backspace", async () => {
    render(
      provided(
        <MultiSelect
          label="Projects"
          items={projects}
          defaultSelectedKeys={new Set(["atlas", "beacon", "cobalt"])}
        />,
      ),
    );

    const atlasChip = document.querySelector<HTMLElement>('[data-chip-id="atlas"]');
    const beaconChip = document.querySelector<HTMLElement>('[data-chip-id="beacon"]');
    const cobaltChip = document.querySelector<HTMLElement>('[data-chip-id="cobalt"]');
    if (!atlasChip || !beaconChip || !cobaltChip) {
      throw new Error("Expected all three chips to be rendered");
    }
    const removeButtons = screen.getAllByRole("button", { name: /^Remove / });

    // One Tab stop: first chip has tabIndex 0, others and remove buttons have -1.
    expect(atlasChip.tabIndex).toBe(0);
    expect(beaconChip.tabIndex).toBe(-1);
    expect(cobaltChip.tabIndex).toBe(-1);
    for (const button of removeButtons) {
      expect(button.tabIndex).toBe(-1);
    }

    atlasChip.focus();
    fireEvent.keyDown(atlasChip, { key: "ArrowRight" });
    expect(document.activeElement).toBe(beaconChip);

    fireEvent.keyDown(beaconChip, { key: "Delete" });
    expect(screen.queryByRole("button", { name: "Remove Beacon Mobile App" })).toBeNull();
    expect(document.activeElement).toBe(cobaltChip);
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Beacon Mobile App removed",
      );
    });

    // Removing last chip (Cobalt) moves focus to previous (Atlas).
    fireEvent.keyDown(cobaltChip, { key: "Backspace" });
    expect(screen.queryByRole("button", { name: "Remove Cobalt Migration" })).toBeNull();
    expect(document.activeElement).toBe(atlasChip);

    // Removing final chip (Atlas) moves focus to input.
    fireEvent.keyDown(atlasChip, { key: "Backspace" });
    expect(screen.queryByRole("button", { name: "Remove Atlas Rebrand" })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Projects" }),
    );
  });

  it("announces additions and enforces maxSelections with hint and one-time limit announcement", async () => {
    render(provided(<MultiSelect label="Projects" items={projects} maxSelections={2} />));

    const input = screen.getByRole("combobox", { name: "Projects" });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const atlas = await screen.findByRole("option", { name: /Atlas Rebrand/ });
    fireEvent.click(atlas);
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Atlas Rebrand added, 1 selected",
      );
    });

    const beacon = screen.getByRole("option", { name: /Beacon Mobile App/ });
    fireEvent.click(beacon);
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Maximum of 2 selected",
      );
    });

    expect(screen.getByRole("note").textContent).toBe("Maximum of 2 selected");
    const cobalt = screen.getByRole("option", { name: /Cobalt Migration/ });
    expect(cobalt.getAttribute("aria-disabled")).toBe("true");
  });
});
