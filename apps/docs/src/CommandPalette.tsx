// Components / Command palette (PLT-66). The usage page, the state matrices and the
// realistic "VPS palette" the stories share.
import {
  Button,
  Calendar,
  CalendarRange,
  CircleDot,
  CommandPalette,
  FolderInput,
  FolderKanban,
  Icon,
  Inbox,
  Keycap,
  ListTodo,
  MenuItem,
  MenuSection,
  Menu,
  Plus,
  Search,
  Tag,
  Timer,
  useCommandPaletteShortcut,
  UserPlus,
  Users,
  X,
  type Key,
  type CommandPaletteProps,
  type Platform,
  VultoProvider,
} from "@vps/ui";
import { PopoverSurface } from "@vps/ui/internal";
import { useState } from "react";
import { stylesheetOf } from "./component-data";
import { SidebarFrame, VpsSidebar } from "./Sidebar";
import {
  SpecimenRow,
  StateMatrix,
  UsagePage,
  chipStates,
  type MatrixState,
} from "./component-page";

/** The palette of the VPS app, with fictional data. Shortcuts are PRD-008 §5's keyboard map. */
export function VpsPaletteItems() {
  return (
    <>
      <MenuSection title="Navigation">
        <MenuItem id="go-inbox" icon={Inbox} shortcut="G then I">
          Go to Inbox
        </MenuItem>
        <MenuItem id="go-my-work" icon={ListTodo} shortcut="G then M">
          Go to My Work
        </MenuItem>
        <MenuItem id="go-projects" icon={FolderKanban} shortcut="G then P">
          Go to Projects
        </MenuItem>
        <MenuItem id="go-planner" icon={CalendarRange} shortcut="G then R">
          Go to Planner
        </MenuItem>
        <MenuItem id="go-people" icon={Users} shortcut="G then E">
          Go to People
        </MenuItem>
      </MenuSection>
      <MenuSection title="Create">
        <MenuItem id="new-task" icon={Plus} shortcut="C">
          New task
        </MenuItem>
        <MenuItem id="new-project" icon={FolderKanban}>
          New project
        </MenuItem>
      </MenuSection>
      <MenuSection title="Actions on this task">
        <MenuItem id="assign" icon={UserPlus} shortcut="A">
          Put a person on it
        </MenuItem>
        <MenuItem id="status" icon={CircleDot} shortcut="S">
          Change status
        </MenuItem>
        <MenuItem id="dates" icon={Calendar} shortcut="D">
          Set dates
        </MenuItem>
        <MenuItem id="estimate" icon={Timer} shortcut="E">
          Set estimate
        </MenuItem>
        <MenuItem id="tags" icon={Tag} shortcut="L">
          Add tags
        </MenuItem>
        <MenuItem id="move" icon={FolderInput} shortcut="M">
          Move to another project
        </MenuItem>
      </MenuSection>
    </>
  );
}

type LauncherProps = Omit<CommandPaletteProps, "isOpen" | "onOpenChange" | "children"> & {
  children?: CommandPaletteProps["children"];
  /** The name of the button that opens the palette. */
  buttonLabel?: string;
};

/**
 * A button and the palette it opens, with the state a page would hold: whether it is open,
 * whether the context chip is still there, and the last action that ran. Opening it again
 * brings the chip back, as it would on a new object.
 */
export function PaletteLauncher({
  children,
  buttonLabel = "Open command palette",
  defaultOpen = false,
  context: initialContext,
  onAction,
  ...palette
}: LauncherProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [context, setContext] = useState(initialContext);
  const [last, setLast] = useState<Key | null>(null);
  return (
    <>
      <Button
        iconStart={Search}
        onPress={() => {
          setContext(initialContext);
          setOpen(true);
        }}
      >
        {buttonLabel}
      </Button>
      <CommandPalette
        {...palette}
        isOpen={open}
        onOpenChange={setOpen}
        context={context}
        onRemoveContext={() => setContext(undefined)}
        onAction={(key) => {
          setLast(key);
          onAction?.(key);
        }}
      >
        {children ?? <VpsPaletteItems />}
      </CommandPalette>
      <p data-testid="last-action">
        {last === null ? "No action has run." : `Ran: ${String(last)}.`}
      </p>
      <p data-testid="context-state">
        {context ? `Context: ${context}.` : "No context chip."}
      </p>
    </>
  );
}

/** The VPS palette, opened with the app's own shortcut as the shell would wire it. */
export function ShortcutPalette({
  platform,
  isDisabled,
}: {
  platform: Platform;
  isDisabled?: boolean;
}) {
  return (
    <VultoProvider platform={platform}>
      <ShortcutLauncher platform={platform} isDisabled={isDisabled} />
    </VultoProvider>
  );
}

function ShortcutLauncher({
  platform,
  isDisabled,
}: {
  platform: Platform;
  isDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useCommandPaletteShortcut({ onOpen: () => setOpen(true), isDisabled });
  return (
    <>
      <p>
        Press <kbd>{platform === "mac" ? "Command" : "Control"}</kbd> and <kbd>K</kbd>{" "}
        anywhere on this page.
      </p>
      <Button iconStart={Search} onPress={() => setOpen(true)}>
        Open command palette
      </Button>
      <CommandPalette
        isOpen={open}
        onOpenChange={setOpen}
        context="in this task"
        onRemoveContext={() => undefined}
      >
        <VpsPaletteItems />
      </CommandPalette>
      <p data-testid="open-state">{open ? "Open." : "Closed."}</p>
    </>
  );
}

const registry = [
  { id: "timesheet", label: "Open my timesheet" },
  { id: "task", label: "New task" },
  { id: "invoice", label: "Go to Invoices" },
  { id: "inbox", label: "Go to Inbox" },
  { id: "planner", label: "Go to Planner" },
] as const;

/** Smaller is better: how far apart the typed letters are. `null` when one is missing. */
function fuzzyScore(label: string, query: string): number | null {
  const text = label.toLowerCase();
  const letters = query.toLowerCase().replaceAll(" ", "");
  let at = -1;
  let score = 0;
  for (const letter of letters) {
    const next = text.indexOf(letter, at + 1);
    if (next === -1) return null;
    score += next - at;
    at = next;
  }
  return score;
}

/** The app's own fuzzy search: the filter is off, and the items come ranked. */
export function FuzzyPalette({ onAction }: { onAction?: (key: Key) => void }) {
  const [query, setQuery] = useState("");
  const ranked = registry
    .map((item) => ({ ...item, score: fuzzyScore(item.label, query) }))
    .filter((item) => item.score !== null)
    .sort((a, b) => Number(a.score) - Number(b.score) || a.label.length - b.label.length);
  return (
    <PaletteLauncher
      buttonLabel="Open palette with fuzzy search"
      filter={false}
      onQueryChange={setQuery}
      onAction={onAction}
      footer={
        <>
          <span>
            <Keycap keys="Up" /> <Keycap keys="Down" /> move
          </span>
          <span>
            <Keycap keys="Enter" /> run
          </span>
          <span>
            <Keycap keys="Escape" /> close
          </span>
        </>
      }
    >
      {ranked.map(({ id, label }) => (
        <MenuItem key={id} id={id}>
          {label}
        </MenuItem>
      ))}
    </PaletteLauncher>
  );
}

const resultRows = ["result", "result with shortcut", "result with sequence"] as const;
const resultStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "disabled",
] as const;

function resultCell(name: string, state: MatrixState) {
  const isDisabled = state === "disabled";
  const label = `Palette result: ${name}`;
  return (
    <PopoverSurface>
      <Menu aria-label={label}>
        {name === "result with shortcut" ? (
          <MenuItem id="new" icon={Plus} shortcut="C" isDisabled={isDisabled}>
            New task
          </MenuItem>
        ) : name === "result with sequence" ? (
          <MenuItem id="go" icon={Inbox} shortcut="G then I" isDisabled={isDisabled}>
            Go to Inbox
          </MenuItem>
        ) : (
          <MenuItem id="plain" icon={FolderKanban} isDisabled={isDisabled}>
            New project
          </MenuItem>
        )}
      </Menu>
    </PopoverSurface>
  );
}

export function PaletteResultStateMatrix() {
  return (
    <StateMatrix
      label="Palette result states"
      rows={resultRows}
      rowHeading="Result"
      states={resultStates}
      target='[role^="menuitem"]'
      render={resultCell}
    />
  );
}

/** The context chip's remove button: the chip itself is static, so it has one control. */
export function PaletteChipStateMatrix() {
  return (
    <StateMatrix
      label="Palette context chip states"
      rows={["context chip"]}
      rowHeading="Part"
      states={chipStates.filter((state) => state !== "disabled")}
      target="button"
      render={() => <PaletteChipSpecimen />}
    />
  );
}

/** The chip alone, as the palette draws it, for the state matrix. */
function PaletteChipSpecimen() {
  return (
    <span className="vps-selection-chip vps-palette__chip" data-shape="pill">
      <span className="vps-selection-chip__label">in this task</span>
      <button
        type="button"
        className="vps-selection-chip__remove"
        aria-label="Remove context: in this task"
      >
        <Icon icon={X} size="sm" color="inherit" />
      </button>
    </span>
  );
}

export function CommandPalettePage() {
  return (
    <UsagePage
      title="Command palette"
      summary="A modal search over every action in the product. Type to filter grouped results, move with the arrow keys while the cursor stays in the field, and press Enter to run one. It opens with Command K or Control K."
      links="Linear ENG-006 §5, §6, §7, §8, §14.3, §14.5, §16 · PRD-008 §5 · ADR-013 · PLT-66"
      purposeNote="Use the palette for the actions and places a person can reach by name: go to a page, create an object, act on the object in front of them. Open it below, or press Command K or Control K."
      purpose={<ShortcutPalette platform="other" />}
      anatomy={[
        [
          "Scrim",
          "bg.scrim over the page. It is the only translucent layer (§5), and a press on it closes the palette.",
        ],
        [
          "Panel",
          "An opaque bg.overlay surface, size.overlay.palette wide (the viewport minus 16 on a narrow screen), radius.panel, a hairline and elevation 3, near the top of the window.",
        ],
        [
          "Field",
          "A search field at the top. Focus starts here and stays here: the results are reached by virtual focus.",
        ],
        [
          "Context chip",
          "Optional. The PLT-61 pill before the field, naming the current object, such as in this task. It has its own remove button, and Backspace in an empty field removes it too.",
        ],
        [
          "Section",
          "A group of results under a muted header. A section with no matching result disappears, header included.",
        ],
        [
          "Result",
          "The Menu's item: 32 px tall in both densities, with a 16 px icon, a label and optional shortcut keycaps. The shortcut is part of its accessible name.",
        ],
        [
          "Empty state",
          "No results for the typed text, shown in the list and announced politely to screen readers.",
        ],
        [
          "Footer",
          "Optional. A quiet line under the results for a key hint, made of keycaps and a word each.",
        ],
      ]}
      variantsNote="The palette on its own, with a context chip, with the app's own fuzzy search and a footer hint, and with a query that matches nothing. Each button opens that palette in a real modal; the Open, With context and Empty stories show them already open."
      variants={
        <>
          <SpecimenRow label="plain">
            <PaletteLauncher buttonLabel="Open palette" />
          </SpecimenRow>
          <SpecimenRow label="with context chip">
            <PaletteLauncher
              buttonLabel="Open palette in this task"
              context="in this task"
            />
          </SpecimenRow>
          <SpecimenRow label="fuzzy search and a footer">
            <FuzzyPalette />
          </SpecimenRow>
          <SpecimenRow label="empty state">
            <PaletteLauncher buttonLabel="Open palette, no results" defaultQuery="zzz" />
          </SpecimenRow>
        </>
      }
      statesNote="A result in default, hover, pressed, focus-visible and disabled, with and without a shortcut or a sequence, and the context chip's remove button. The field shows the focus ring when focused by the keyboard, and the results use the Menu's focus: the hover fill plus a ring inside the item."
      states={
        <>
          <PaletteResultStateMatrix />
          <PaletteChipStateMatrix />
        </>
      }
      keyboard={[
        ["Command K, Control K", "Opens the palette from anywhere in the app."],
        [
          "Type",
          "Filters the results: the text is matched anywhere in a label, ignoring case. Pass filter to match in another way, or filter={false} to rank the items yourself in onQueryChange.",
        ],
        [
          "Arrow Down, Arrow Up",
          "Move through the results. Focus stays in the field; the focused result is announced.",
        ],
        ["Enter", "Runs the focused result and closes the palette."],
        [
          "Backspace",
          "In an empty field, removes the context chip. Otherwise it deletes a character.",
        ],
        [
          "Escape",
          "Clears the field when it has text, and closes the palette when it is empty. Focus returns to where it was.",
        ],
        [
          "Tab",
          "Moves between the chip's remove button and the field, and stays inside the palette.",
        ],
      ]}
      accessibility={[
        "The palette is a modal dialog with an accessible name. Focus moves into the field, is trapped while it is open, and returns to the control that opened it.",
        "The field is a search box with an accessible name; the results are a menu named Results, and the arrow keys move a virtual focus through them (aria-activedescendant).",
        "A section is a group named by its header. An item with a shortcut is named by its label then the keys as drawn, such as New task C, so the visible text is inside the name (WCAG 2.5.3).",
        "An empty result list is announced by a polite status message, which is in the page before it changes, so it is read: No results for the typed text.",
        "The chip has a remove button with its own name, Remove context, and the same removal is on Backspace, so it does not need a pointer.",
        "The shortcut ignores key presses while an input method is composing text, and does nothing while another modal is open.",
        "Text meets 4.5:1 and icons, the focus ring and state strokes 3:1, in both themes, on the panel and the hover and pressed fills. The scrim never carries text.",
        "The scrim and panel fade within motion.fast, and with reduced motion that is all they do: nothing moves.",
        "Results are at least 44 px tall on touch screens, and the panel is the viewport minus 16 wide.",
      ]}
      doItems={[
        "Name every result with a verb or a place: New task, Go to Inbox.",
        "Group results into sections, and keep the current object's actions together.",
        "Show a shortcut for an action that has one, so the palette teaches the keys.",
        "Offer a context chip when the palette would act on one object, and let it be removed.",
      ]}
      dontItems={[
        "Put form fields or long content in the palette; it runs commands and goes to places.",
        "Open it over another modal, or bind Command K to anything else.",
        "Hide the empty state: say what was searched for and that nothing matched.",
        "Use the palette as the only way to reach an action.",
      ]}
      stylesheets={[
        stylesheetOf("Popover"),
        stylesheetOf("Menu"),
        stylesheetOf("SelectionChip"),
        stylesheetOf("CommandPalette"),
      ]}
    />
  );
}

/**
 * The VPS sidebar and the palette the shell would pair with it: the switcher's search button
 * and the shortcut both open the palette, and the new button runs the create key's action.
 */
export function SidebarWithPalette(props: { defaultOpen?: boolean }) {
  return (
    <VultoProvider platform="other">
      <SidebarAndPalette {...props} />
    </VultoProvider>
  );
}

function SidebarAndPalette({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [created, setCreated] = useState(0);
  useCommandPaletteShortcut({ onOpen: () => setOpen(true) });
  // The stories' decorator already frames the sidebar in a row, so the status lines go in a
  // column with it and take no width from the sidebar.
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minInlineSize: 0 }}>
      <SidebarFrame>
        <VpsSidebar
          onSearch={() => setOpen(true)}
          onNew={() => setCreated((n) => n + 1)}
        />
      </SidebarFrame>
      <CommandPalette isOpen={open} onOpenChange={setOpen}>
        <VpsPaletteItems />
      </CommandPalette>
      <p data-testid="open-state">{open ? "Open." : "Closed."}</p>
      <p data-testid="created">{`New pressed ${String(created)} times.`}</p>
    </div>
  );
}
