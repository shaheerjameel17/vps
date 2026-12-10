// Components / Menu (PLT-64). A button opens a list of actions or choices.
import {
  Copy,
  Ellipsis,
  IconButton,
  Link,
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
  Pencil,
  PopoverSurface,
  SubmenuItem,
  Tag,
  Trash2,
  Users,
  type MenuSelectionMode,
} from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";

/** The items of the usual task menu: shortcuts, a submenu, a danger item. */
export function taskItems() {
  return (
    <>
      <MenuSection title="Task">
        <MenuItem id="edit" icon={Pencil} shortcut="E">
          Edit
        </MenuItem>
        <MenuItem id="copy-link" icon={Link} shortcut="Mod+Shift+C" platform="other">
          Copy link
        </MenuItem>
        <MenuItem id="duplicate" icon={Copy}>
          Duplicate
        </MenuItem>
        <SubmenuItem id="assign" icon={Users} menu={assignItems()}>
          Assign to
        </SubmenuItem>
        <MenuItem id="archive" isDisabled>
          Archive
        </MenuItem>
      </MenuSection>
      <MenuSeparator />
      <MenuItem id="delete" icon={Trash2} isDanger shortcut="Mod+D" platform="other">
        Delete task
      </MenuItem>
    </>
  );
}

export function assignItems() {
  return (
    <>
      <MenuItem id="ada">Ada Lovelace</MenuItem>
      <MenuItem id="grace">Grace Hopper</MenuItem>
      <MenuItem id="alan">Alan Turing</MenuItem>
    </>
  );
}

/** The items of a menu of choices: a section header and a check on the chosen ones. */
export function viewItems() {
  return (
    <MenuSection title="Show">
      <MenuItem id="labels" icon={Tag}>
        Labels
      </MenuItem>
      <MenuItem id="assignee" icon={Users}>
        Assignee
      </MenuItem>
      <MenuItem id="dates" icon={Pencil}>
        Dates
      </MenuItem>
    </MenuSection>
  );
}

export const taskMenu = (
  <IconButton icon={Ellipsis} label="Task actions" variant="ghost" />
);

export const stateRows = [
  "label only",
  "icon and shortcut",
  "chosen",
  "submenu",
  "danger",
] as const;

function row(name: string, state: MatrixState) {
  const isDisabled = state === "disabled";
  const label = `Menu: ${name}`;
  switch (name) {
    case "icon and shortcut":
      return (
        <Menu aria-label={label}>
          <MenuItem id="edit" icon={Pencil} shortcut="E" isDisabled={isDisabled}>
            Edit
          </MenuItem>
        </Menu>
      );
    case "chosen":
      return (
        <Menu
          aria-label={label}
          selectionMode="multiple"
          defaultSelectedKeys={new Set(["labels"])}
        >
          <MenuItem id="labels" icon={Tag} isDisabled={isDisabled}>
            Labels
          </MenuItem>
        </Menu>
      );
    case "submenu":
      return (
        <Menu aria-label={label}>
          <SubmenuItem
            id="assign"
            icon={Users}
            isDisabled={isDisabled}
            menu={assignItems()}
          >
            Assign to
          </SubmenuItem>
        </Menu>
      );
    case "danger":
      return (
        <Menu aria-label={label}>
          <MenuItem id="delete" icon={Trash2} isDanger isDisabled={isDisabled}>
            Delete task
          </MenuItem>
        </Menu>
      );
    default:
      return (
        <Menu aria-label={label}>
          <MenuItem id="edit" isDisabled={isDisabled}>
            Edit
          </MenuItem>
        </Menu>
      );
  }
}

export const menuStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "disabled",
] as const;

export function MenuStateMatrix() {
  return (
    <StateMatrix
      label="Menu item states"
      rows={stateRows}
      rowHeading="Item"
      states={menuStates}
      target='[role^="menuitem"]'
      render={(name, state) => <PopoverSurface>{row(name, state)}</PopoverSurface>}
    />
  );
}

/** The menu in the page, with every part, for the page and the Surface story. */
export function MenuSurfaceSpecimen({
  selection = "none",
}: {
  selection?: MenuSelectionMode;
}) {
  return (
    <PopoverSurface>
      <Menu
        aria-label={selection === "none" ? "Task menu" : `Show, ${selection} choice`}
        {...(selection === "single"
          ? { selectionMode: "single", defaultSelectedKey: "labels" }
          : selection === "multiple"
            ? {
                selectionMode: "multiple",
                defaultSelectedKeys: new Set(["labels", "dates"]),
              }
            : { selectionMode: "none" })}
      >
        {selection === "none" ? taskItems() : viewItems()}
      </Menu>
    </PopoverSurface>
  );
}

export function MenuPage() {
  return (
    <UsagePage
      title="Menu"
      summary="A button that opens a list of actions, or of choices. Each row has an optional icon, a label and an optional shortcut, and ends in a submenu chevron or a check."
      links="Linear ENG-006 §5, §6, §8, §14.3, §14.1 · ADR-013 · PLT-64 · PLT-29 (shortcuts as keycaps)"
      purposeNote="Use a menu for actions on one thing (the … button on a row or a page), and for a short list of display choices. For one value from a long list use a select; for content that is not a list of actions use a popover."
      purpose={<MenuTrigger trigger={taskMenu}>{taskItems()}</MenuTrigger>}
      anatomy={[
        [
          "Surface",
          "The shared popover card: bg.overlay, hairline, elevation 2, radius card (12), 4 px padding.",
        ],
        [
          "Item",
          "32 px tall with an inset hover at radius.control. Icon (16 px, optional), label, shortcut keycaps (optional), then the end slot.",
        ],
        [
          "End slot",
          "A chevron for an item that opens a submenu, or a check for a chosen item in a menu with a selection mode. The slot is reserved in a selection menu so labels stay aligned.",
        ],
        [
          "Section",
          "A group of items under a muted header; the group is named by its header.",
        ],
        ["Separator", "A hairline between groups. Danger items sit last, below one."],
        [
          "Danger item",
          "status.danger.text and icon. It must have an icon, which is the second signal beside the colour (§8), and it sits apart from the other items.",
        ],
      ]}
      variantsNote="Actions, with sections, shortcuts, a submenu and a danger item. Choices, with a single or a multiple selection and a check on the chosen items."
      variants={
        <>
          <SpecimenRow label="actions">
            <MenuSurfaceSpecimen />
          </SpecimenRow>
          <SpecimenRow label="single choice">
            <MenuSurfaceSpecimen selection="single" />
          </SpecimenRow>
          <SpecimenRow label="multiple choice">
            <MenuSurfaceSpecimen selection="multiple" />
          </SpecimenRow>
        </>
      }
      statesNote="Label only, with icon and shortcut, chosen, with a submenu and danger, each in default, hover, pressed, focus-visible and disabled. Focus is the hover fill plus a ring drawn inside the item. The open menu and submenu are in the Open and Submenu stories."
      states={<MenuStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the trigger."],
        [
          "Enter, Space, Arrow Down",
          "Open the menu on the trigger. Arrow Down focuses the first item; Arrow Up opens it on the last.",
        ],
        ["Arrow Up, Arrow Down", "Move through the items. Disabled items are skipped."],
        ["Home, End", "Move to the first and last item."],
        ["Type", "Jumps to the item that starts with the typed text."],
        [
          "Enter, Space",
          "Choose the focused item. The menu closes, except in a multiple selection.",
        ],
        ["Arrow Right", "On an item with a submenu: open it and move into it."],
        ["Arrow Left, Escape", "Close the submenu, or the menu, and return focus."],
      ]}
      accessibility={[
        "The trigger is a button with aria-haspopup menu and aria-expanded; the list is role menu, with menuitem items.",
        "With a single selection the items are menuitemradio, and with a multiple selection menuitemcheckbox, each with aria-checked.",
        "A chosen item has a check, and a danger item has an icon: neither is shown by colour alone (§8).",
        "A section is role group, named by its header; a separator is role separator.",
        "An item with a shortcut is named by its label followed by the keys as they are drawn, such as Copy link Ctrl Shift C, so the visible text is inside the name (WCAG 2.5.3).",
        "Text meets 4.5:1 and icons, checks and rings 3:1, in both themes, on the overlay and on the hover and pressed fills.",
        "Items are at least 44 px tall on touch screens.",
      ]}
      doItems={[
        "Start each label with a verb: Edit, Copy link, Delete task.",
        "Put destructive items last, under a separator, with an icon.",
        "Show a shortcut for an action that has one.",
        "Use an icon on every item of a group or on none.",
      ]}
      dontItems={[
        "Put more than about eight items in one menu; group them or use a select.",
        "Nest a submenu inside a submenu.",
        "Hide a disabled item that people expect; say why in the page.",
        "Use colour as the only mark of a chosen or a danger item.",
      ]}
      stylesheets={[stylesheetOf("Popover"), stylesheetOf("Menu")]}
    />
  );
}
