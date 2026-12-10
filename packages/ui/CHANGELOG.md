# Changelog

All notable changes to `@shaheerjameel17/vps-ui` (`@vps/ui`) are documented here, newest first.
Breaking changes are marked **BREAKING**.

## 0.1.0

First versioned release of the Vulto Design System (`packages/ui`) for the prototype to consume.

### Tokens and styling

- **Design tokens (`ENG-006` r20):** semantic colour, typography, spacing, sizing, radius, border,
  elevation, and motion tokens exported as CSS custom properties and JS constants.
- **Single stylesheet (`@vps/ui/styles.css`):** holds all token definitions and component styles
  in a fixed cascade order; import once at the app root before app styles.
- **Themes and density:** controlled via `data-theme="light" | "dark"` and
  `data-density="comfortable" | "compact"` on the root element.

### Components (C01 to C04)

- **Provider and utilities:** `VultoProvider` (platform, locale, clock), `parseBusinessDate`.
- **Actions and inputs:** `Button`, `IconButton`, `Keycap`, `Checkbox`, `CheckboxGroup`,
  `CheckboxMark`, `Radio`, `RadioGroup`, `Select`, `Switch`, `TextField`, `TextArea`, `Label`,
  `Description`, `FieldError`.
- **Chips and status:** `FilterChip`, `SelectionChipGroup`, `LabelChip`, `StatusLabel`, `DateChip`.
- **Navigation and menus:** `Tabs`, `Sidebar` (`SidebarItem`, `SidebarSection`, `SidebarSubItem`,
  `SidebarSwitcher`), `Menu` (`MenuTrigger`, `MenuItem`, `MenuSection`, `MenuSeparator`,
  `SubmenuItem`), `CommandPalette`, `useCommandPaletteShortcut`.
- **Data display:** `Avatar`, `AvatarGroup`, `List`, `ListRow`, `GroupBand`, `PropertyList`,
  `PropertyRow`, `InboxList`, `InboxItem`, `Table` (`TableHeader`, `TableColumn`, `TableBody`,
  `TableRow`, `TableCell`), table cells (`TextCell`, `NumberCell`, `DateCell`, `DurationCell`,
  `PersonCell`, `PriorityCell`, `StatusCell`, `TaskStatusCell`, `LabelsCell`, `EmptyCellValue`),
  `Board` (`BoardColumn`, `BoardCard`), `Icon`, `TaskStatusIcon`, `PriorityIcon`.
- **Panels and overlays:** `SidePanel` (`SidePanelProvider`, `PanelToggle`), `PanelStack`,
  `PanelSection`, `PeekPanel`, `PopoverTrigger`, `Tooltip`, `Dialog`, `ConfirmDialog`.
- **Feedback and states:** `InlineAlert`, `Banner`, `ToastRegion`, `createToastQueue`, `EmptyState`,
  `ErrorState`, `LoadingState`.

### API conventions (`ENG-006` §19.7)

- **Own public types:** consumers import every type (`Key`, `Selection`, `SortDescriptor`,
  `Placement`, `Person`, `LabelValue`, `HeadingLevel`, `ColumnSize`, `BusinessDate`, `Instant`)
  from `@vps/ui`, never from `react-aria-components`.
- **String IDs:** collection keys (`Key`) are always strings.
- **Consistent props:** `selectedKey` / `onSelectionChange` (single select) and `selectedKeys` /
  `onSelectionChange` (multi-select), `onAction` for item activation, `description` for body copy,
  `onDismiss` for inline dismissal, and `isPending` for busy state.
- **Typed business dates:** `BusinessDate` (`YYYY-MM-DD` without time or zone) created via
  `parseBusinessDate`.

### Known limits

- No date pickers or combobox components yet.
- `Board` has not yet been tested in right-to-left (RTL) layouts.
- `Switch` thumb position does not flip in RTL layouts.
