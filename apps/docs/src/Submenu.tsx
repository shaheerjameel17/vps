// Components / Submenu (PLT-64). An item of a menu that opens a second menu beside it.
import {
  IconButton,
  Ellipsis,
  Menu,
  MenuItem,
  MenuTrigger,
  Pencil,
  SubmenuItem,
  Users,
} from "@vps/ui";
import { PopoverSurface } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";
import { assignItems } from "./Menu";

export const submenuTrigger = (
  <IconButton icon={Ellipsis} label="Task actions" variant="ghost" />
);

export function submenuParent() {
  return (
    <>
      <MenuItem id="edit" icon={Pencil}>
        Edit
      </MenuItem>
      <SubmenuItem id="assign" icon={Users} menu={assignItems()}>
        Assign to
      </SubmenuItem>
    </>
  );
}

export function SubmenuPage() {
  return (
    <UsagePage
      title="Submenu"
      summary="An item of a menu that opens a second menu beside it. It is for a short list of options that belong to one action, such as who to assign a task to."
      links="Linear ENG-006 §6 (Dropdown menu: submenu), §8, §14.3 · ADR-013 · PLT-64"
      purposeNote="Use a submenu when one action has a short set of options and the menu is the right place to choose. One level only: a submenu never holds another submenu. For a long list of options use a select or a popover with search."
      purpose={
        <MenuTrigger trigger={submenuTrigger} aria-label="Task actions">
          {submenuParent()}
        </MenuTrigger>
      }
      anatomy={[
        [
          "Item",
          "A menu item that ends in a chevron. Its icon, label and shortcut are the item's, as in a menu.",
        ],
        [
          "Submenu",
          "A second menu on the shared popover card, opened beside the item. Its first row lines up with the item that opened it, 4 px from the parent card.",
        ],
        [
          "Hover intent",
          "Resting the pointer on the item opens the submenu after 200 ms, so crossing other items on the way does not open them. The keyboard opens it at once.",
        ],
      ]}
      variantsNote="A submenu of plain items, as here, or of a section of choices with a selection mode. Open the Open story to see it beside its item."
      variants={
        <PopoverSurface>
          <Menu aria-label="Task actions, with a submenu">{submenuParent()}</Menu>
        </PopoverSurface>
      }
      statesNote="The item that opened a submenu keeps its hover fill while the submenu is open. The open submenu is the Open story."
      states={
        <PopoverSurface>
          <Menu aria-label="Task actions, submenu item">
            <SubmenuItem id="assign" icon={Users} isDisabled menu={assignItems()}>
              Assign to (disabled)
            </SubmenuItem>
          </Menu>
        </PopoverSurface>
      }
      keyboard={[
        [
          "Arrow Right",
          "On an item with a submenu: open it and move focus to its first item.",
        ],
        [
          "Arrow Left",
          "In a submenu: close it and return focus to the item that opened it.",
        ],
        ["Arrow Up, Arrow Down", "Move through the submenu's items."],
        [
          "Enter, Space",
          "On the item: open the submenu. On a submenu item: choose it and close every menu.",
        ],
        ["Escape", "Closes the submenu and returns focus to its item."],
      ]}
      accessibility={[
        "The item is a menuitem with aria-haspopup menu and aria-expanded; the submenu is a role menu named by its item.",
        "The chevron is a second signal that the item opens something; it is hidden from assistive technology because aria-haspopup says it.",
        "Contrast and targets are the menu's.",
      ]}
      doItems={[
        "Keep a submenu to about eight items.",
        "Name the item for the action, and the options for the values: Assign to, then names.",
      ]}
      dontItems={[
        "Nest a submenu in a submenu; flatten the options or use a popover.",
        "Put the only way to do something in a submenu with no shortcut.",
      ]}
      stylesheets={[stylesheetOf("Popover"), stylesheetOf("Menu")]}
    />
  );
}
