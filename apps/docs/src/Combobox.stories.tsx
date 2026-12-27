import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, Combobox, Dialog, type ComboboxItem, type Key } from "@vps/ui";
import { useEffect, useRef, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  ComboboxPage,
  ComboboxStateMatrix,
  personItems,
  plainItems,
  projectItems,
} from "./Combobox";
import { FieldFrame } from "./component-page";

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
  title: "Components/Combobox",
  component: Combobox,
  args: {
    label: "Owner",
    description: "Search by name or email.",
    errorMessage: "Choose an owner.",
    placeholder: "Search people…",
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
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ComboboxPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <ComboboxStateMatrix />,
};

export const Open: Story = {
  args: { defaultOpen: true, defaultSelectedKey: "ananya" },
  decorators: [openDecorator],
};

export const Loading: Story = {
  args: { defaultOpen: true, items: [], isPending: true, loadingLabel: "people" },
  decorators: [openDecorator],
};

export const Empty: Story = {
  args: { defaultOpen: true, items: [], defaultInputValue: "zzz" },
  decorators: [openDecorator],
};

export const PersonAndProject: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: "var(--space-16)" }}>
      <FieldFrame>
        <Combobox
          label="Person"
          placeholder="Search people…"
          items={personItems}
          defaultSelectedKey="tariq"
        />
      </FieldFrame>
      <FieldFrame>
        <Combobox
          label="Project"
          placeholder="Search projects…"
          items={projectItems}
          defaultSelectedKey="atlas"
        />
      </FieldFrame>
      <FieldFrame>
        <Combobox label="Practice" placeholder="Search practices…" items={plainItems} />
      </FieldFrame>
    </div>
  ),
};

/** Typing filters, announces results politely, ArrowDown + Enter selects, second Escape clears. */
export const KeyboardAndAnnouncement: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Owner/ });
    await userEvent.tab();
    await expect(input).toHaveFocus();

    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();
    await expect(input).toHaveFocus();

    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("ananya"));
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());

    // Second Escape while closed clears the input and selection.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith(null));
    await expect(input).toHaveValue("");
  },
};

export const InsideDialog: Story = {
  parameters: { layout: "padded" },
  render: function DialogStory(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Assign owner</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Assign owner">
          <Combobox
            label="Owner"
            placeholder="Search people…"
            items={personItems}
            onSelectionChange={args.onSelectionChange}
          />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("button", { name: "Assign owner" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Assign owner",
    });

    const input = within(dialog).getByRole("combobox", { name: /Owner/ });
    await userEvent.click(input);
    await expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();

    // First Escape closes the popover, leaving the dialog open.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(
      within(document.body).getByRole("dialog", { name: "Assign owner" }),
    ).toBeInTheDocument();

    // Reopen, pick a value, then close the dialog with Escape.
    await userEvent.type(input, "ananya");
    await within(document.body).findByRole("listbox");
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });
    input.focus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("ananya"));
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());

    // Second Escape on Combobox clears if non-empty, then Escape closes Dialog.
    input.focus();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Assign owner" }),
      ).toBeNull(),
    );
  },
};

const asyncPeopleDirectory: ReadonlyArray<ComboboxItem & { team: string }> = [
  {
    id: "ananya",
    label: "Ananya Rao",
    variant: "person",
    email: "ananya@vulto.co",
    team: "ops",
  },
  {
    id: "tariq",
    label: "Tariq Mansoor",
    variant: "person",
    email: "tariq@vulto.co",
    team: "finance",
  },
  {
    id: "clara",
    label: "Clara Lindqvist",
    variant: "person",
    email: "clara@vulto.co",
    team: "ops",
  },
];

/**
 * Controlled-items async search: server results match on `team` ("ops") rather than visible
 * label/email, proving no second client-side filter hides them.
 */
export const AsyncSearch: Story = {
  decorators: [openDecorator],
  render: function AsyncSearchStory(args) {
    const [inputValue, setInputValue] = useState("");
    const [selectedKey, setSelectedKey] = useState<Key | null>(null);
    const [items, setItems] = useState<readonly ComboboxItem[]>(asyncPeopleDirectory);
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
        setItems(asyncPeopleDirectory);
        return;
      }
      setIsPending(true);
      timerRef.current = setTimeout(() => {
        setItems(
          asyncPeopleDirectory.filter(
            (person) =>
              person.team.includes(query) ||
              person.label.toLowerCase().includes(query) ||
              (person.email?.toLowerCase().includes(query) ?? false),
          ),
        );
        setIsPending(false);
      }, 60);
    };

    return (
      <Combobox
        label="Owner"
        description="Search by name, email, or team code (try 'ops')."
        placeholder="Search people…"
        items={items}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        selectedKey={selectedKey}
        onSelectionChange={(key) => {
          setSelectedKey(key);
          args.onSelectionChange?.(key);
        }}
        isPending={isPending}
        loadingLabel="people"
      />
    );
  },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Owner/ });
    await userEvent.click(input);
    await userEvent.type(input, "ops");

    // Pending state shows loading indicator and announces without flashing "No results".
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("Loading people");
    });

    // Server returns Ananya & Clara matching team="ops" (not in label/email).
    await within(document.body).findByRole("option", { name: /Ananya Rao/ });
    await within(document.body).findByRole("option", { name: /Clara Lindqvist/ });
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("2 results available");
    });

    // The first result is highlighted already, so Enter alone picks it (PLT-149).
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("ananya"));
    await waitFor(() => expect(input).toHaveValue("Ananya Rao"));
  },
};

/** Typing a unique prefix highlights the match, and Enter picks it and writes its label. */
export const FirstMatchOnEnter: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Owner/ });
    await userEvent.type(input, "tar");
    const option = await within(document.body).findByRole("option", {
      name: /Tariq Mansoor/,
    });
    await waitFor(() =>
      expect(input).toHaveAttribute("aria-activedescendant", option.id),
    );
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(1);
    await expect(args.onSelectionChange).toHaveBeenCalledWith("tariq");
    await expect(input).toHaveValue("Tariq Mansoor");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
  },
};

/** `selectedKey` set from outside fills the field with the label, and `null` empties it. */
export const ChosenFromOutside: Story = {
  decorators: [framed],
  render: function Outside(args) {
    const [owner, setOwner] = useState<Key | null>("ananya");
    return (
      <>
        <Combobox {...args} selectedKey={owner} onSelectionChange={setOwner} />
        <Button onPress={() => setOwner("clara")}>Assign Clara</Button>
        <Button onPress={() => setOwner(null)}>Unassign</Button>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Owner/ });
    await expect(input).toHaveValue("Ananya Rao");
    await userEvent.click(view.getByRole("button", { name: "Assign Clara" }));
    await expect(input).toHaveValue("Clara Lindqvist");
    await userEvent.click(view.getByRole("button", { name: "Unassign" }));
    await expect(input).toHaveValue("");
  },
};

/** Text that matches nobody does not stay behind: leaving the field shows the choice again. */
export const LeavingUnmatchedText: Story = {
  decorators: [framed],
  args: { defaultSelectedKey: "ananya" },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Owner/ });
    await userEvent.clear(input);
    await userEvent.type(input, "nobody here");
    const list = await within(document.body).findByRole("listbox");
    await expect(await within(list).findByText("No results")).toBeInTheDocument();
    await userEvent.tab();
    await waitFor(() => expect(input).toHaveValue("Ananya Rao"));
    await expect(args.onSelectionChange).not.toHaveBeenCalled();
  },
};
