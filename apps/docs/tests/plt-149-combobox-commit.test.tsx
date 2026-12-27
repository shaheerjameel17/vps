// @vitest-environment jsdom
// Combobox: Enter picks the first match, and the field always shows the chosen label
// (Linear PLT-149; ENG-006 §23.2).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Combobox, type ComboboxItem, type ComboboxProps, type Key } from "@vps/ui";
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

const projects: readonly ComboboxItem[] = [
  { id: "atlas", label: "ATL-APP · Atlas rebrand" },
  { id: "beacon", label: "BCN-WEB · Beacon website" },
  { id: "beacon-app", label: "BCN-APP · Beacon mobile" },
];

const input = () => screen.getByRole("combobox", { name: "Project" }) as HTMLInputElement;
const active = () => {
  const id = input().getAttribute("aria-activedescendant");
  return id ? document.getElementById(id)?.textContent : undefined;
};

function type(value: string) {
  if (document.activeElement !== input()) input().focus();
  fireEvent.change(input(), { target: { value } });
}

const press = (key: string) => fireEvent.keyDown(input(), { key });
const leave = () => fireEvent.blur(input());

function show(props: Partial<ComboboxProps> = {}) {
  return render(provided(<Combobox label="Project" items={projects} {...props} />));
}

describe("PLT-149 the first match", () => {
  it("is highlighted while filtering, and Enter picks it", async () => {
    const onSelectionChange = vi.fn();
    show({ onSelectionChange });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(onSelectionChange).toHaveBeenCalledWith("beacon");
    expect(input().value).toBe("BCN-WEB · Beacon website");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("follows the text, and arrows still move from it", async () => {
    const onSelectionChange = vi.fn();
    show({ onSelectionChange });
    type("a");
    await waitFor(() => expect(active()).toContain("Atlas"));
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("ArrowDown");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
    press("Enter");
    expect(onSelectionChange).toHaveBeenCalledWith("beacon-app");
  });

  it("skips an item that cannot be chosen", async () => {
    show({
      items: projects.map((item) =>
        item.id === "beacon" ? { ...item, isDisabled: true } : item,
      ),
    });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon mobile"));
  });

  it("is not highlighted before anything is typed, or while the list is pending", async () => {
    show({ defaultOpen: true });
    await screen.findByRole("listbox");
    expect(active()).toBeUndefined();
    cleanup();

    show({ isPending: true });
    type("BCN");
    await screen.findByRole("listbox");
    expect(active()).toBeUndefined();
  });
});

describe("PLT-149 the chosen label", () => {
  it("is written when an item is picked with the mouse, controlled or not", async () => {
    function Controlled() {
      const [text, setText] = useState("");
      const [key, setKey] = useState<Key | null>(null);
      return (
        <Combobox
          label="Project"
          items={projects}
          inputValue={text}
          onInputChange={setText}
          selectedKey={key}
          onSelectionChange={setKey}
        />
      );
    }
    for (const picker of [
      <Combobox key="plain" label="Project" items={projects} />,
      <Controlled key="controlled" />,
    ]) {
      render(provided(picker));
      type("BCN-WEB");
      fireEvent.click(await screen.findByRole("option", { name: /Beacon website/ }));
      expect(input().value).toBe("BCN-WEB · Beacon website");
      cleanup();
    }
  });

  it("follows selectedKey from outside, with no defaultInputValue", () => {
    const { rerender } = show({ selectedKey: "atlas" });
    expect(input().value).toBe("ATL-APP · Atlas rebrand");
    const again = (props: Partial<ComboboxProps>) =>
      rerender(provided(<Combobox label="Project" items={projects} {...props} />));
    again({ selectedKey: "beacon" });
    expect(input().value).toBe("BCN-WEB · Beacon website");
    again({ selectedKey: null });
    expect(input().value).toBe("");
  });

  it("appears when the items arrive later, and stays when they go", () => {
    const { rerender } = show({ selectedKey: "atlas", items: [] });
    expect(input().value).toBe("");
    rerender(provided(<Combobox label="Project" items={projects} selectedKey="atlas" />));
    expect(input().value).toBe("ATL-APP · Atlas rebrand");
    rerender(provided(<Combobox label="Project" items={[]} selectedKey="atlas" />));
    expect(input().value).toBe("ATL-APP · Atlas rebrand");
  });

  it("goes back to the old label when the parent refuses the pick", async () => {
    show({ selectedKey: "atlas" });
    type("BCN");
    await waitFor(() => expect(active()).toContain("Beacon website"));
    press("Enter");
    expect(input().value).toBe("ATL-APP · Atlas rebrand");
  });
});

describe("PLT-149 leaving the field", () => {
  it("restores the chosen label, and tells nobody that the choice changed", async () => {
    const onSelectionChange = vi.fn();
    show({ defaultSelectedKey: "atlas", onSelectionChange });
    for (const text of ["zzz", "BCN", ""]) {
      type(text);
      leave();
      await waitFor(() => expect(input().value).toBe("ATL-APP · Atlas rebrand"));
      input().blur();
    }
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it("clears the text when nothing is chosen, controlled or not", async () => {
    function Controlled() {
      const [text, setText] = useState("");
      return (
        <Combobox
          label="Project"
          items={projects}
          inputValue={text}
          onInputChange={setText}
        />
      );
    }
    for (const picker of [
      <Combobox key="plain" label="Project" items={projects} />,
      <Controlled key="controlled" />,
    ]) {
      render(provided(picker));
      type("zzz");
      leave();
      await waitFor(() => expect(input().value).toBe(""));
      cleanup();
    }
  });

  it("keeps the first Escape for the list: it closes and stays closed", async () => {
    // The chosen item is not among the results, as in an async search.
    const { rerender } = show({ selectedKey: "atlas" });
    rerender(
      provided(
        <Combobox label="Project" items={projects.slice(1)} selectedKey="atlas" />,
      ),
    );
    type("BCN");
    await screen.findByRole("listbox");
    press("Escape");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input().value).toBe("ATL-APP · Atlas rebrand");
  });
});
