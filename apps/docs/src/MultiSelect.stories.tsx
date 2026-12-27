import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, Dialog, MultiSelect, type ComboboxItem } from "@vps/ui";
import { useEffect, useRef, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { personItems, projectItems } from "./Combobox";
import { FieldFrame } from "./component-page";
import { MultiSelectPage, MultiSelectStateMatrix } from "./MultiSelect";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const openDecorator: Decorator = (Story) => (
  <div style={{ minBlockSize: "var(--size-overlay-dialog-sm)" }}>
    <FieldFrame>
      <Story />
    </FieldFrame>
  </div>
);

const meta = {
  title: "Components/Multi-select",
  component: MultiSelect,
  args: {
    label: "Assignees",
    description: "Pick one or more people.",
    errorMessage: "Select at least one person.",
    placeholder: "Add assignees…",
    items: personItems,
    onSelectionChange: fn(),
    onInputChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isInvalid: { control: "boolean" },
    isPending: { control: "boolean" },
  },
} satisfies Meta<typeof MultiSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <MultiSelectPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <MultiSelectStateMatrix />,
};

export const Open: Story = {
  args: {
    defaultOpen: true,
    defaultSelectedKeys: new Set(["ananya", "tariq"]),
  },
  decorators: [openDecorator],
};

export const Loading: Story = {
  args: { defaultOpen: true, items: [], isPending: true, loadingLabel: "assignees" },
  decorators: [openDecorator],
};

export const Empty: Story = {
  args: { defaultOpen: true, items: [], defaultInputValue: "zzz" },
  decorators: [openDecorator],
};

export const ManyChips: Story = {
  parameters: { layout: "padded" },
  args: {
    label: "Projects",
    items: projectItems,
    defaultSelectedKeys: new Set(["atlas", "beacon", "cobalt", "delta"]),
  },
  decorators: [framed],
};

export const NarrowOverflow: Story = {
  parameters: { layout: "padded" },
  args: {
    label: "Projects",
    items: projectItems,
    defaultSelectedKeys: new Set(["atlas", "beacon", "cobalt", "delta"]),
    maxVisibleChips: 2,
  },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "var(--size-column-board)", inlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
};

/** Typing filters, announces results politely, Enter selects, Backspace and chip button remove. */
export const KeyboardAndAnnouncement: Story = {
  args: {
    defaultSelectedKeys: new Set(["tariq"]),
  },
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Assignees/ });
    input.focus();
    await expect(input).toHaveFocus();

    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();

    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    input.focus();
    const option = await within(document.body).findByRole("option", {
      name: /Ananya Rao/,
    });
    await userEvent.click(option);
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalled());
    const lastCall = (args.onSelectionChange as ReturnType<typeof fn>).mock.calls.at(
      -1,
    )?.[0];
    expect(lastCall).toBeInstanceOf(Set);
    expect([...lastCall]).toEqual(expect.arrayContaining(["tariq", "ananya"]));

    // Clear input then Backspace on empty input removes the last chip (Ananya, added after Tariq).
    await userEvent.clear(input);
    await userEvent.keyboard("{Backspace}");

    // Close popover, then remove remaining chip (Tariq) via its accessible remove button.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(view.queryByRole("button", { name: "Remove Ananya Rao" })).toBeNull();
    const removeTariq = view.getByRole("button", { name: "Remove Tariq Mansoor" });
    await userEvent.click(removeTariq);
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Tariq Mansoor" })).toBeNull();
    });
  },
};

export const InsideDialog: Story = {
  parameters: { layout: "padded" },
  render: function DialogStory(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Edit assignees</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Edit assignees">
          <MultiSelect
            label="Assignees"
            placeholder="Add assignees…"
            items={personItems}
            onSelectionChange={args.onSelectionChange}
          />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("button", { name: "Edit assignees" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Edit assignees",
    });

    const input = within(dialog).getByRole("combobox", { name: /Assignees/ });
    input.focus();
    await expect(input).toHaveFocus();
    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalled());
    await expect(within(document.body).getByRole("listbox")).toBeInTheDocument();

    // Clear filter text, then first Escape closes the popover, leaving the dialog open.
    await userEvent.clear(input);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(
      within(dialog).getByRole("button", { name: "Remove Ananya Rao" }),
    ).toBeInTheDocument();
    await expect(
      within(document.body).getByRole("dialog", { name: "Edit assignees" }),
    ).toBeInTheDocument();

    // Second Escape closes the dialog.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit assignees" }),
      ).toBeNull(),
    );
  },
};

const asyncProjectDirectory: ReadonlyArray<ComboboxItem & { client: string }> = [
  {
    id: "atlas",
    label: "Atlas Rebrand",
    variant: "project",
    color: "3",
    client: "meridian",
  },
  {
    id: "beacon",
    label: "Beacon Mobile App",
    variant: "project",
    color: "6",
    client: "northstar",
  },
  {
    id: "cobalt",
    label: "Cobalt Migration",
    variant: "project",
    color: "1",
    client: "meridian",
  },
  {
    id: "delta",
    label: "Delta Portal",
    variant: "project",
    color: "9",
    client: "northstar",
  },
];

/**
 * Controlled-items async search: results match on `client` ("meridian" / "northstar"), and
 * earlier selected chips stay visible when a subsequent search narrows `items`.
 */
export const AsyncSearch: Story = {
  decorators: [openDecorator],
  render: function AsyncMultiSelectStory(args) {
    const [inputValue, setInputValue] = useState("");
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
    const [items, setItems] = useState<readonly ComboboxItem[]>(asyncProjectDirectory);
    const [isPending, setIsPending] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }, []);

    const handleInputChange = (next: string) => {
      setInputValue(next);
      args.onInputChange?.(next);
      if (timerRef.current) clearTimeout(timerRef.current);
      const query = next.trim().toLowerCase();
      if (!query) {
        setIsPending(false);
        setItems(asyncProjectDirectory);
        return;
      }
      setIsPending(true);
      timerRef.current = setTimeout(() => {
        setItems(
          asyncProjectDirectory.filter(
            (project) =>
              project.client.includes(query) ||
              project.label.toLowerCase().includes(query),
          ),
        );
        setIsPending(false);
      }, 60);
    };

    return (
      <MultiSelect
        label="Projects"
        description="Search by project or client code (try 'meridian' or 'northstar')."
        placeholder="Add projects…"
        items={items}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        selectedKeys={selectedKeys}
        onSelectionChange={(keys) => {
          setSelectedKeys(keys);
          args.onSelectionChange?.(keys);
        }}
        isPending={isPending}
        loadingLabel="projects"
      />
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Projects/ });
    await userEvent.click(input);
    await userEvent.type(input, "meridian");

    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("Loading projects");
    });

    const atlas = await within(document.body).findByRole("option", {
      name: /Atlas Rebrand/,
    });
    await within(document.body).findByRole("option", { name: /Cobalt Migration/ });
    await userEvent.click(atlas);

    await expect(
      canvasElement.querySelector('[data-chip-id="atlas"]'),
    ).toBeInTheDocument();
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("Atlas Rebrand added, 1 selected");
    });

    // Narrow search to "northstar": Atlas is no longer in `items`, yet its chip stays.
    await userEvent.clear(input);
    await userEvent.type(input, "northstar");
    const beacon = await within(document.body).findByRole("option", {
      name: /Beacon Mobile App/,
    });
    await expect(
      canvasElement.querySelector('[data-chip-id="atlas"]'),
    ).toBeInTheDocument();

    await userEvent.click(beacon);
    await userEvent.clear(input);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(
      view.getByRole("button", { name: "Remove Atlas Rebrand" }),
    ).toBeInTheDocument();
    await expect(
      view.getByRole("button", { name: "Remove Beacon Mobile App" }),
    ).toBeInTheDocument();
  },
};

/**
 * Roving chip group: one Tab stop for all chips, Left/Right arrows move between chips,
 * Delete/Backspace remove the focused chip, focus moves to next -> previous -> input, and
 * removals are announced.
 */
export const ChipKeyboardModel: Story = {
  decorators: [framed],
  args: {
    label: "Projects",
    items: projectItems,
    defaultSelectedKeys: new Set(["atlas", "beacon", "cobalt"]),
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Projects/ });

    // One Tab stop enters the chip group on the first chip.
    await userEvent.tab();
    const atlasChip = canvasElement.querySelector<HTMLElement>('[data-chip-id="atlas"]');
    await expect(atlasChip).toHaveFocus();

    // Next Tab goes straight to the input (not to Beacon/Cobalt or remove buttons).
    await userEvent.tab();
    await expect(input).toHaveFocus();

    // Shift+Tab returns to the roving chip, Left/Right move between chips.
    await userEvent.tab({ shift: true });
    await expect(atlasChip).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    const beaconChip = canvasElement.querySelector<HTMLElement>(
      '[data-chip-id="beacon"]',
    );
    await expect(beaconChip).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    const cobaltChip = canvasElement.querySelector<HTMLElement>(
      '[data-chip-id="cobalt"]',
    );
    await expect(cobaltChip).toHaveFocus();

    await userEvent.keyboard("{ArrowLeft}");
    await expect(beaconChip).toHaveFocus();

    // Delete removes Beacon, announces it, and moves focus to the next chip (Cobalt).
    await userEvent.keyboard("{Delete}");
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Beacon Mobile App" })).toBeNull();
    });
    await expect(
      canvasElement.querySelector<HTMLElement>('[data-chip-id="cobalt"]'),
    ).toHaveFocus();
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Beacon Mobile App removed",
      );
    });

    // Backspace on the last chip (Cobalt) removes it and moves focus to previous (Atlas).
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Cobalt Migration" })).toBeNull();
    });
    await expect(
      canvasElement.querySelector<HTMLElement>('[data-chip-id="atlas"]'),
    ).toHaveFocus();

    // Backspace on the only remaining chip (Atlas) removes it and moves focus to input.
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Atlas Rebrand" })).toBeNull();
    });
    await expect(input).toHaveFocus();
  },
};

/**
 * `maxSelections` disables further unselected options, shows a short hint in the popover, and
 * announces "Maximum of N selected" once when the limit is hit.
 */
export const MaxSelections: Story = {
  decorators: [openDecorator],
  args: {
    label: "Projects",
    items: projectItems,
    maxSelections: 2,
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Projects/ });
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");

    const atlas = await within(document.body).findByRole("option", {
      name: /Atlas Rebrand/,
    });
    await userEvent.click(atlas);
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Atlas Rebrand added, 1 selected",
      );
    });

    const beacon = await within(document.body).findByRole("option", {
      name: /Beacon Mobile App/,
    });
    await userEvent.click(beacon);
    await waitFor(() => {
      expect(document.querySelector(".vps-announcer")?.textContent).toContain(
        "Maximum of 2 selected",
      );
    });

    await expect(within(document.body).getByRole("note")).toHaveTextContent(
      "Maximum of 2 selected",
    );
    const cobalt = within(document.body).getByRole("option", {
      name: /Cobalt Migration/,
    });
    await expect(cobalt).toHaveAttribute("aria-disabled", "true");

    // Removing one re-enables further options and clears the hint.
    await userEvent.click(
      view.getByRole("button", { name: "Remove Beacon Mobile App", hidden: true }),
    );
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(within(document.body).queryByRole("note")).toBeNull();
    });
    await expect(
      await within(document.body).findByRole("option", { name: /Cobalt Migration/ }),
    ).not.toHaveAttribute("aria-disabled", "true");
  },
};

/** Typing highlights the first match that is not chosen yet, and Enter adds it. */
export const FirstMatchOnEnter: Story = {
  decorators: [framed],
  args: { defaultSelectedKeys: new Set(["ananya"]) },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Assignees/ });
    await userEvent.type(input, "tar");
    const option = await within(document.body).findByRole("option", {
      name: /Tariq Mansoor/,
    });
    await waitFor(() =>
      expect(input).toHaveAttribute("aria-activedescendant", option.id),
    );
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(1);
    await expect(args.onSelectionChange).toHaveBeenCalledWith(
      new Set(["ananya", "tariq"]),
    );
  },
};
