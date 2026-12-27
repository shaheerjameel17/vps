# Changelog

All notable changes to `@shaheerjameel17/vps-ui` (`@vps/ui`) are documented here, newest first.
Breaking changes are marked **BREAKING**.

## Unreleased

Components and fixes that the prototype asked for (`ENG-006` r25 §23). Every new prop is optional and nothing is removed or renamed.

### Added

- **`FormDialog` (`PLT-176`):** a `Dialog` that is one form. It takes the fields as children, `actionLabel`, `cancelLabel`, `isPending`, `isDanger` and `errorMessage`, and passes `ref`, `onSubmit` and `noValidate` to its form. Enter submits, a second submit does nothing while one is pending, and a refused submit keeps what was typed. The app closes it when the work is done.
- **`PageTitle` (`PLT-176`):** the top of a page's body: a level 1 heading, an optional `description`, and `actions` at the inline end that go below the title where there is no room. `PageHeader`, the bar with the breadcrumb and the tabs, stays as it is.
- **`DurationField` `allowsNegative` (`PLT-154`):** takes `-2h` for a change to an amount and shows it as "−2 h". Without it, a negative duration is still an error. `parseDuration` has the same option.
- **`PlannerGrid` day marks and `onFocusedKeyChange` (`PLT-150`):** `PlannerCell` takes `closedDays` and `overDays`, lists of `{ date, label }` (the new type `DayMark`). A closed day is a bar in its place in the week, and an over day adds the alert icon to a week that is not over as a whole. Both are in the cell's description and in the popover. `onFocusedKeyChange` hears the focused cell's key, or `null`. The legend gains an entry for each mark the grid holds.
- **`DayLoadStrip` (`PLT-140`):** a person's load for each day against capacity, stacked by project, with the new allocation marked. It takes `days` and `projects`, fits a `lg` `Dialog` for up to six weeks, names the days over capacity in text, and has a list that says every day for screen readers.
- **`StatusStepper` (`PLT-142`):** a read-only ordered list of steps with the current one marked, such as Open, Submitted, Approved.
- **`ProgressBar` (`PLT-138`):** how much of an amount is used, as a bar and a text such as "212 of 320 h". It has the status tones, goes past 100 with a line at the limit and the part over it marked, and fits a table cell and a `PropertyRow`.
- **`MetricTile` (`PLT-129`):** a label, a number with a short unit, an optional `ProgressBar`, and an optional `detail` in a tooltip that is also read by screen readers. Tiles in one row are equally tall.
- **`PropertyRow` `calendar`, `duration`, `selectionMode="multiple"` and `isOpen` (`PLT-136`):** a value can open a calendar, a duration field or a menu of several choices. Every editor takes `isOpen` and `onOpenChange`, so an app shortcut can open it.
- **`Timeline` (`PLT-128`, `PLT-139`):** a read-only timeline for a project plan and for allocations. Rows, with or without groups, hold dated bars (committed, tentative, unfilled, free, over capacity) and milestone and due markers, on a week, month or quarter scale. Arrow keys, J and K move between rows and bars, `onAction` hears a bar and `onRowAction` a row, and hover and focus open a card.
- **`ActivityStream` (`PLT-130`):** comments and changes in one list, the newest last, with a filter (All, Comments, Changes), an empty and a loading state. New items are announced politely. `mentions` marks the names in a comment.
- **`CommentComposer` (`PLT-130`):** a plain-text field over several lines. "@" lists the `people` that match, and Mod+Enter or the button calls `onSubmit` with the text and the keys of the people it mentions. Of several people with one name, only the one picked from the list is reported (`PLT-166`); a typed name counts when one person has it.
- **`MobileBar` and `AppShell` `mobileBar` (`PLT-101`):** three to five places at the bottom of a phone, with an optional count. `AppShell` shows the bar while it is 640 px wide or less; above that nothing changes. An item with `opensSidebar` opens the sidebar's drawer.
- **`WeekGrid` (`PLT-141`):** a week of time, Monday to Sunday, with one duration per cell (`1:30`, `1.5`, `90m`), a checkbox per row such as Billable, and totals against the capacity that the app passes. Tab goes to the next day, the arrows and Enter move between cells, and a locked week or row can only be read.
- **`Board` `onMove` and `canMove` (`PLT-131`):** cards move between columns and within one, by pointer, touch or keyboard (Alt+Enter picks a card up, Tab and the arrows choose the place, Enter drops it, Escape cancels). `onMove` hears the card, the column's `id` and the place in it, and the app applies the move. It can return `false`, or a promise of it, to refuse. Without `onMove` nothing changes.
- **`TableGroup` (`PLT-137`):** group rows in a `Table`, each with a label, a count and a collapse, under the one column header. The arrow keys go through all groups, and a heading is never part of the selection. A table with groups is a `treegrid`; one without stays a `grid`.
- **`VultoProvider` `holidays` (`PLT-118`):** the holidays every calendar marks, set once. A picker with `holidays` of its own uses those.
- **`Avatar` `isUnfilled` (`PLT-143`):** a dashed circle for a seat that nobody has yet. `PlannerGrid` uses it for unfilled rows.
- **`ObjectPageSection` `isCollapsible` (`PLT-144`):** the heading closes and opens the section, and `actions` stay. `isExpanded`, `defaultExpanded` and `onExpandedChange` work as on `PanelSection`.
- **`Tooltip` `rows` (`PLT-147`):** a few rows of label and value under the label, with figures that line up. They are part of the trigger's description.
- **`CommandPalette` `filter` and `footer` (`PLT-133`):** `filter` replaces the built-in search, and `false` turns it off for an app that ranks its own items. `footer` is a quiet line under the results, for a key hint.
- **`InboxItem` `decision`, `InboxList` `onFocusedKeyChange` and `renderEmptyState` (`PLT-134`):** a short line and two or three labelled buttons in an item, reached with Arrow Right.
- **`EmptyState`, `ErrorState` and `NoPermissionState` `headingLevel={1}` (`PLT-173`):** for a page that shows nothing but the state, so that it has a main heading. The default is still 2, and the title looks the same. The shared type `HeadingLevel` is still 2 to 4.

### Changed behaviour

These are the only changes an existing screen can notice without a new prop (§23.3 and the audit clean-up, `PLT-118`).

- **`Dialog` (`PLT-177`):** it opens with the focus in its first enabled, editable field, so a person can type at once. A field with `autoFocus` wins, and radios, segments, checkboxes, switches and sliders are passed over. Without a field, and on a touch screen, the focus is on the dialog as before. The focus opens no list or calendar. `ConfirmDialog` still focuses Cancel first.
- **`Timeline` (`PLT-178`):** the label of a month or a quarter is never cut off. Where the part in view is too narrow for "Dec 2026" it says "Dec", or nothing, at every scroll position, on every scale and in every language.
- **`DurationField` (`PLT-154`):** Enter commits the typed value before the form submits, also when the form keeps the value in its own state. Outside a form, Enter commits as leaving the field does. A decimal comma, `1,5`, is read as `1.5`.
- **`Combobox` (`PLT-149`):** while you type, the first match is highlighted, so Enter picks it. The field shows the chosen item's label however the item was chosen, also when `selectedKey` is set from outside, so `defaultInputValue` is not needed for that any more. Leaving the field with other text in it, or closing the list with Escape, brings the label back, or clears the text when nothing is chosen. Clear and a second Escape still remove the choice.
- **`DateRangePicker` (`PLT-148`):** typed dates are never swapped. `onChange` runs when both dates are complete and in order, not for a half-typed year, and with `null` when the field is left with a date missing. An end before the start is an error.
- **`MultiSelect` (`PLT-167`):** while you type, the first match that is not chosen yet is highlighted, as in `Combobox`, so Enter adds it. Tab adds it too, as it does with any highlighted item.
- **`DatePicker` (`PLT-167`):** typed dates follow the rules of `DateRangePicker`. `onChange` runs when the date is whole, not for a half-typed year, and with `null` when the field is left with a part missing, not while it is being cleared. A year of fewer than four digits is an error. Choosing the date that is already there reports nothing.
- **`List`, `GroupedList` and `Table` (`PLT-146`):** Shift+click and Shift+Arrow select the whole range when the selection is controlled too, and clearing it from outside works. `GroupedList` had this fault even when it was not controlled.
- **Row keys (`PLT-132`):** in `List`, `GroupedList`, `Table`, `Board`, `InboxList` and `PlannerGrid`, J and K move like Arrow Down and Arrow Up, and X toggles the selection of the focused row where selection is on. In `PlannerGrid`, X selects the focused cell without opening it. Typing any other letter no longer moves the focus, so an app shortcut can act on the focused row. The keys do nothing in a text field, and menus, `Select` and `Combobox` keep their type-ahead.
- **`PlannerGrid` unfilled rows (`PLT-150`):** a row of kind `unfilled` shows the hours that are needed ("16 h") in a dashed cell, not a share of capacity in the load colours. The legend says "Unfilled need".
- **`StatusLabel` (`PLT-151`):** the warning dot is orange and the danger dot is red in both themes. They were nearly the same colour.
- **`GroupedList` (`PLT-118`):** with `"all"` selected, unchecking one row keeps the rows of a collapsed group selected, and `defaultSelectedKeys="all"` works.
- **`PercentSlider` (`PLT-118`):** the value is announced once, as "40%".
- **`DatePicker` and `DateRangePicker` (`PLT-118`):** the month buttons and the preset group are named in German and Arabic too, not only in English.
- **`AvatarGroup` (`PLT-118`):** the "+N" keeps the size of the initials and widens, where it used to shrink to under 5 px.
- **Touch screens (`PLT-118`):** checkboxes, radios, switches, the buttons and options of `Combobox` and `MultiSelect`, calendars and the remove button of a chip are 44 px targets. A mouse sees no change.

## 0.3.0 - 2026-12-26

Quieter chrome, solid avatars and softer panels (`ENG-006` r24 §22). Every new prop is optional and nothing is removed or renamed, so code written for 0.2.1 compiles as it is. The look changes in many places.

### What a consumer changes

1. **Give the page a height (needed, `PLT-155`).** `AppShell` fills its parent, so `html`, `body` and the root element need `height: 100%`. Then the sheet scrolls and the page does not. A wrapper of your own that was only there to position the content can go: the shell's scrollers are positioned now.
2. **Connect the router (recommended, `PLT-145`).** Pass your router's functions to `VultoProvider`, inside the router, and remove your own React Aria `RouterProvider` and the `react-aria-components` dependency. With React Router:

   ```tsx
   import { VultoProvider } from "@vps/ui";
   import { Outlet, useHref, useNavigate } from "react-router";

   export function Root() {
     const navigate = useNavigate();
     return (
       <VultoProvider locale="en-GB" navigate={navigate} useHref={useHref}>
         <Outlet />
       </VultoProvider>
     );
   }
   ```

3. **Replace overrides of `.vps-*` classes (recommended).** Use `columnSizing="fluid"` and `cardTitle="full"` on `Board`, `position="viewport"` on `PeekPanel`, and `isPanelOpen={false}` on `ObjectPage` to hide the panel for one view.
4. **Replace home-made text links (recommended, `PLT-152`).** Use `TextLink`. `Link` is still the chain icon, not a link.

### Added

- **`VultoProvider` `navigate` and `useHref` (`PLT-145`):** `Sidebar` items, `Breadcrumb` crumbs, `TextLink` and every other link with an `href` go through the app's router without loading a document. A new tab, a download and another site stay with the browser. The type `RouterOptions` is exported. Without these props, links are plain links, as before.
- **`TextLink` (`PLT-152`, `ENG-006` §22.5):** `variant="inline"` for a sentence (underlined) and `variant="standalone"` for a value or a list entry (underlined on hover and focus). `isExternal` opens a new tab with an icon, `rel="noopener noreferrer"` and words for screen readers. `routerOptions` is handed to `navigate`.
- **`ObjectPage` `onTitleChange` (`PLT-135`):** the title is edited in place. Press it, or Enter on it, to edit; Enter or leaving the field saves; Escape cancels; an empty title restores the old one. It stays an `h1`. `editTitleLabel` sets the words for assistive technology.
- **`Board` `columnSizing` and `cardTitle` (`PLT-153`):** `fluid` columns share the board's width, down to three quarters of `size.column.board`; `full` shows whole titles. The defaults, `fixed` and `clamp`, are what 0.2.1 did.
- **`PeekPanel` `position` (`PLT-153`):** `viewport` docks the card to the window with its own scroll. The default, `container`, is what 0.2.1 did.
- **`LabelChip` `leading` (`PLT-157`):** an icon or an avatar in place of the dot.
- **Tokens (`PLT-156`):** `color/avatar/1` to `color/avatar/10` and `color/avatar/on`.

### Changed

- **Selected tab, segment and sidebar item, toolbar toggles and the current row (`PLT-155`, §22.1):** a neutral fill with no visible outline. This covers every `ViewToolbar` button that is on, active or open, and `PanelToggle` anywhere, which now shows that its panel is open. It also covers the current row of `List`, `GroupedList`, `Table` and the inbox; a row that is both checked and current keeps its stroke. The outline returns under `prefers-contrast: more` and `forced-colors: active`. Focus rings and board cards are the same.
- **Tabs, secondary buttons and chips (`PLT-155`, §22.2):** quiet fills and hairlines. Nothing changes size.
- **`Sidebar` (`PLT-155`, §22.3):** no line above the footer, more space between groups, and no border on the workspace mark.
- **`Avatar` (`PLT-156`, §22.4):** solid fills with white initials, no border and no ring. A person keeps the same colour number.
- **`PanelSection` and `ObjectPage` (`PLT-157`, §22.5):** a section is a soft card with a muted title and no shadow, and the panel column has no fill and no side line. A `List` in a section takes the card's fill.

### Fixed

- **Scrollers in `AppShell`, `ObjectPage`, `SidePanel`, `PeekPanel` and `Sidebar` (`PLT-155`):** they are positioned, so visually hidden content inside them no longer makes the document taller than the window.

## 0.2.1 - 2026-12-13

### Fixed

- **`MultiSelect` seen-items cache (`PLT-124`, `ENG-006` §20.2, `ADR-013`; audit `B-13`):** replaced the render-time mutation of `seenItemsRef.current` with React state adjusted during render (shallow-equality guard) and also updated when the user picks an item (no `useEffect`), so the component is safe under concurrent rendering and the React Compiler while keeping selected chip labels across async search item changes (`PLT-103`).
- **Calendar day labels localised (`PLT-123`, `ENG-006` §20.2, §21.2; audit `B-06`):** `CalendarDayCell` now builds day cells directly with React Aria's `useCalendarCell` and `useLocalizedStringFormatter` instead of mutating `aria-label` in a dependency-less `useLayoutEffect` with hard-coded English strings and regexes. Appended status words (`today`, `holiday`, `non-working day`, `unavailable`) are localised (`en-US`, `de-DE`, `ar`; `en-GB` falls back to `en-US`), `en-US` announcements remain unchanged, and the redundant shadowed `.vps-calendar__sr` span and CSS rule are removed.

### Changed

- **`ViewToolbar` docs (`PLT-123`, `ENG-006` §21.2; audit `B-07`):** documented the semantic distinction between the Insights view toggle (`aria-pressed`, optional `aria-controls`) and the Side panel disclosure rendered through `PanelToggle` (`aria-expanded` + `aria-controls`), and fixed the stale JSDoc on `isPanelSelected`.

## 0.2.0 - 2026-12-13

### Fixed

- **`DurationField` form submit and reset (`PLT-121`, `ENG-006` §19.7, §20.2; audit `B-02`):** commits valid drafts synchronously on owning-form `submit` (capture-phase `submit` listener updating the hidden input synchronously, with microtask restore for controlled values, so Enter, submit button click without blur, and `form.requestSubmit()` all submit canonical integer minutes), blocks invalid drafts with the existing `FieldShell` error path, and listens for owning-form `reset` with cleanup to restore `defaultValue` (or empty), clear draft text and internal error, and reset the hidden input.

- **Loading and focus announcements (`PLT-109`, `ENG-006` §19.7, §20.3; audit `A-14`, `A-16`, `A-19`):**
  - `Table` (`A-14`): added optional `loadingLabel?: string` prop (names the thing only, e.g. `"projects"`) and announced loading via the persistent `<Announcement>` helper using `loadingText(loadingLabel)` (falling back to `"Loading"` when omitted) instead of an empty `role="status"` region on the skeleton.
  - `GroupedList` (`A-16`): pressing Clear in the bulk bar now returns focus to the last focused row (or the grid container if no row was focused) once the selection clears and the bulk bar unmounts.
  - `Announcement` (`A-19`): spaced queued and back-to-back polite announcements by `announcementSpacingMs` (`200` ms, exported from `@vps/ui/internal`), keyed the announcer store on `globalThis` via `Symbol.for("@vps/ui/announcer-store")` (matching `modalLayer`) so duplicate package copies share one region, and warned in development via `devWarn` when rendered without a `VultoProvider` (no warning in production, never throws).

- **Shell and panel overlays (`PLT-110`, `ENG-006` §19.7, §20.3; audit `A-11`, `A-20`, `A-32`):**
  - `AppShell` (`A-11`): registered the open overlay drawer in the shared `ModalLayer` stack (keeping the single persistent sidebar instance from `PLT-94`) and replaced the capture-phase Escape listener with a bubble-phase listener that respects `defaultPrevented`, `isTopModal()`, and inner menus/listboxes/dialogs so Escape closes only the topmost overlay and focus returns to the toggle.
  - `AppShell` (`A-11`, `A-32`): applied `dir="rtl"` from `useLocale().direction` so `VultoProvider locale="ar"` mirrors the shell and drawer automatically, and replaced the hard-coded `translateX(-100%)` with a direction-aware CSS custom property (`--vps-drawer-shift`).
  - `SidePanel`, `PanelToggle`, `ViewToolbar`, `ObjectPage` (`A-20`): unified on one disclosure panel model. `ViewToolbar`'s panel toggle now renders `PanelToggle` (`aria-expanded` + `aria-controls` instead of `aria-pressed`), and `ObjectPage` now renders the shared internal `SidePanelSurface` (`class="vps-side-panel vps-object-page__panel"`). `PanelToggle` gains optional additive props (`isOpen`, `onOpenChange`, `aria-controls`, `shortcut`) for standalone use outside `SidePanelProvider`.
  - `AppShell.css`, `PageHeader.css`, `PeekPanel.css`, `Breadcrumb.css`, `useIsScrollable` (`A-32`): removed dead drawer rules (`.vps-app-shell__drawer-modal`, `__drawer`, `__drawer-body`, entering/exiting animations) and dead breadcrumb link rules (`.vps-page-header__link`, `.vps-peek__link`); restored coarse-pointer touch sizing on `.vps-breadcrumb__link`; guarded `useIsScrollable`'s `ResizeObserver` when unavailable.

- **Shared input and pattern primitives & form validation parity (`PLT-115`, `ENG-006` §19.7, §20.2, §20.3; audit `A-23`, `A-25`):**
  - `DurationField` (`A-23`): submits canonical integer minutes via a hidden `<input type="hidden" name={name}>` (the visible text input is display only), and derives display text from the committed value when not editing so a controlled `value` never drifts after a rejected or clamped blur.
  - `DurationField`, `PercentSlider`, and `SegmentedControl` (`A-23`): added `validate`, `isInvalid`, and `errorMessage` parity with `TextField` via the internal `FieldShell` (plus `description`, `isRequired`, and `validationBehavior` on `SegmentedControl`, and `validationBehavior` on `PercentSlider`). All new props are additive and optional.
  - Extracted internal primitives (`A-25`, not exported from `@vps/ui`): `FieldShell`, `FieldBox`, `ListBoxPopover`, `useControlledState`, `useFocusReturn`, `devWarn`/`devWarnOnce`, shared `categorical.css`, shared `icon-button.css`, and `useDatePickerBase`. Replaced ad-hoc `getComputedStyle(...).direction` checks in `GroupBand`, `MultiSelect`, and `PlannerGrid` with `useLocale().direction`.

- **PlannerGrid hardening (`PLT-111`, part 1 of 2; audit `A-15`, `A-17`, `A-18`, `A-34`):**
  - Sticky scroll clearance (`A-15`): added token-based `scroll-padding` on `.vps-planner__scroll` and `scroll-margin` on cells, total cells, and group headers so keyboard-focused cells never hide under the sticky header row or sticky name column.
  - Cell math and labels (`A-17`): unified cell derivation in `derivePlannerCell`, decided overallocation from whole minutes (including zero-capacity weeks with committed work), guarded `NaN`/`Infinity`/negative inputs so they never throw or render `NaN`, and delegated `formatPlannerHours` to `formatDuration` (`"0 m"` instead of `"0 h"`).
  - Render performance (`A-18`): memoised derived cell data, memoised `PlannerGridCell`, replaced per-cell handlers with grid-level event delegation, and skipped unchanged `setFocusPos` updates so moving focus across 5,200 cells re-renders O(1) (2) cells instead of all 5,200.
  - Keyboard and semantics (`A-34`): initial tab stop now respects `selectedKey` / `defaultSelectedKey`; group and totals rows are reachable via grid keys (`Arrow`, `Home`/`End`, `Ctrl`/`Cmd+Home`/`End`); group rows use `aria-colspan` on the spanning `rowheader` instead of empty gridcells; unselected data cells explicitly set `aria-selected="false"`.

- **Peek and list keyboard contract (`PLT-106`, `ENG-006` §7, §19.7, §20.3; `PRD-008` §5; audit `A-08`, `A-33`):**
  - `PeekPanel`: `J` and `K` stepping now intercepts in the capture phase on `document` (while preserving `isTyping`, modal, and inner-overlay guards) so React Aria type-ahead on `List`, `GroupedList`, `Table`, and `Board` rows starting with `J` or `K` no longer swallows the step.
  - `PeekPanel`: `Escape` now ignores text fields outside the peek panel so pressing `Escape` in a filter field does not close the peek.
  - `PeekPanel`: default `breadcrumbLabel` is now `"Peek breadcrumb"` (distinct from `PageHeader`'s `"Breadcrumb"`), and its breadcrumb marks the last crumb `aria-current="location"`.

- **Calendar accessibility (`PLT-107`, audit `A-07`, `A-22`):**
  - `DatePicker` & `DateRangePicker`: appended holiday names (and `"holiday"` fallback when unnamed), `"non-working day"`, `"today"`, and `"unavailable"` to the calendar cell's computed `aria-label` so screen readers announce them alongside the date and selection state.
  - `DatePicker` & `DateRangePicker`: removed the Compact `sm` trigger size reduction so every interactive target (trigger, calendar navigation buttons, day cells, and presets) meets the ≥24 px WCAG 2.5.8 minimum in both Compact and Comfortable densities without enlarging the visible glyph.
  - `DateRangePicker`: presets whose range falls wholly or partly outside `minValue`/`maxValue` are now disabled with `aria-disabled="true"` and `data-disabled` styling instead of ignoring bounds.

### Breaking

- **BREAKING — `CheckboxMark` moved to `@vps/ui/internal` (`PLT-125`; audit `B-09`):** removed the internal checkmark SVG helper `CheckboxMark` from the public `@vps/ui` exports (`@vps/ui/internal` still re-exports it for package docs and tests). **Migration:** no external consumer or docs use it; use `Checkbox` instead.
- **BREAKING — `RadioGroup` and `CheckboxGroup` selection props (`PLT-104`, `ENG-006` §19.7):** renamed `value`, `defaultValue`, and `onChange` to `selectedKey`, `defaultSelectedKey`, and `onSelectionChange` on `RadioGroup`, and to `selectedKeys`, `defaultSelectedKeys`, and `onSelectionChange(Set<string>)` on `CheckboxGroup`. **Migration:** replace `value`/`defaultValue`/`onChange` with `selectedKey`/`defaultSelectedKey`/`onSelectionChange` on `RadioGroup`, and use `Set<string>` with `selectedKeys`/`defaultSelectedKeys`/`onSelectionChange` on `CheckboxGroup`.
- **BREAKING — `resolvedThemes` and `resolvedDensities` moved to `@vps/ui/internal` (`PLT-104`):** removed `resolvedThemes` and `resolvedDensities` from the public `@vps/ui` entry so primitive token maps stay internal. **Migration:** use CSS custom properties or semantic token constants (`color`, `space`, `size`, etc.) from `@vps/ui`.

### Added

- **Duration helpers exported from `@vps/ui` (`PLT-125`, `ENG-006` §20.1; audit `B-08`):** re-exported `formatDuration`, `parseDuration`, and `DurationStyle` from the public `@vps/ui` entry with JSDoc; `@vps/ui/internal` keeps re-exporting them.
- **Component JSDoc (`PLT-125`; audit `B-12`):** added concise `/** ... */` JSDoc directly above exported PascalCase component declarations that lacked it so hover tooltips show descriptions in consumers' editors.
- **`PlannerGrid` localisation props (`PLT-111`, part 1 of 2; `ENG-006` §19.7; audit `A-34`):** added optional `legendLabel`, `closedLabel`, `closeDetailsLabel`, `allocationsLabel`, and `labels?: Partial<PlannerGridLabels>` props (with `PlannerGridLabels` exported from `@vps/ui`) so all visible and accessible PlannerGrid strings can be overridden without hard-coded English defaults.
- **`NoPermissionState` and `Lock` icon (`PLT-108`, `ENG-006` §7, §8, §19.7, §20.3, §20.4; `PRD-008`; audit `A-09`):**
  - Added `NoPermissionState` (built on `StateBlock` primitives, with `page` and `inline` sizes, `HeadingLevel`, optional `action` with keyless `onAction` and optional `link`, no retry button, and one-time polite announcement via `Announcement`), exported from `@vps/ui` alongside `NoPermissionStateProps`, `NoPermissionStateAction`, and `NoPermissionStateLink`.
  - Added `Lock` to the icon registry (`packages/ui/src/icons/`).
- **`Sidebar` `footer` slot (`PLT-108`, `ENG-006` §7; audit `A-38`):** added an optional `footer?: ReactNode` prop to `Sidebar`, pinned below the scrollable navigation list with semantic tokens.
- **`onFocusedKeyChange`, `usePeekList`, and `Breadcrumb` `currentKind` (`PLT-106`, `ENG-006` §7, §19.7, §20.3; `PRD-008` §5; audit `A-08`, `A-33`):**
  - Added `onFocusedKeyChange?: (key: Key | null) => void` to `List`, `GroupedList`, `Table`, and `Board` so an open peek can follow arrow-key row focus movement.
  - Added and exported `usePeekList` (with `UsePeekListOptions` and `UsePeekListResult`) from `@vps/ui` to coordinate `onAction`, `onFocusedKeyChange`, `onPrevious`/`onNext` focus-follow, and `returnFocus` across collections.
  - Added `currentKind?: "page" | "location"` (`BreadcrumbCurrentKind`) to `Breadcrumb` (default `"page"`).
- **`Combobox` and `MultiSelect` async search and chip keyboard model (`PLT-103`, audit `A-03`, `A-21`):**
  - `Combobox` and `MultiSelect` now skip client-side filtering when `inputValue` is controlled (`items` rendered as returned by the server), announce `"Loading <loadingLabel>"` through the persistent live region while `isPending`, and never flash `"No results"` while pending.
  - `MultiSelect` preserves selected chips across server-side search narrowing via an internal seen-items cache and an optional `getItem(key)` resolver prop.
  - `MultiSelect` chips now form one roving Tab stop (`ArrowLeft`/`ArrowRight`/`Home`/`End` navigation, `Backspace`/`Delete` removal with focus moving to next chip, previous chip, or input), announce `"<name> added, N selected"` and `"<name> removed"`, and support `maxSelections` (disabling further options, showing a popover hint, and announcing `"Maximum of N selected"` once when reached).
- **Tokens (`PLT-105`, `ENG-006` §20.3):** added `color/border/field-hover` (`neutral.550` `#5E6779` Light, `ink.11` `#8D929B` Dark; `5.69:1`/`5.89:1` on `bg.surface`) for ≥3:1 hover/open borders and the calendar today outline.
- **`Breadcrumb` (`PLT-94`):** extracted shared breadcrumb navigation component (`items`, `label`, `className`) from `PageHeader` and `PeekPanel` using React Aria `Breadcrumbs`/`Breadcrumb` with `aria-current="page"` on the final item and RTL-mirrored separators. `PeekPanel`'s `PeekBreadcrumbItem` type was renamed to `BreadcrumbItem` (structurally compatible).
- **Tokens (`PLT-94`):** added `size/topbar` (`44px`, used by `PageHeader` in place of `size.touch`) and `size/column/reading` (`760px`, used by `ObjectPage` in place of `size.overlay.dialog-lg + space.40`); documented `appShellCollapseWidth` (`800`), `objectPageStackWidth` (`720`), and `viewToolbarCollapseWidth` (`400`) together in `breakpoints.ts`.

### Changed

- **RTL direction source (`PLT-115`, audit `A-25`):** RTL layout in `MultiSelect`, `GroupBand`, `PlannerGrid`, and `GroupedList` is now read from `useLocale().direction` (set through `VultoProvider locale=...`) instead of the computed CSS `direction` of the DOM, so a page that sets `dir="rtl"` without an RTL locale no longer flips these components.
- **`DisplayOptions` default layouts and `SidebarSection` `HeadingLevel` (`PLT-108`, `ENG-006` §20.4; audit `A-38`):**
  - Removed the unimplemented `"timeline"` option from `defaultDisplayLayouts` (`DisplayOptions` now defaults to `List` and `Board`; custom layouts remain supported via the `layouts` prop).
  - Updated `SidebarSectionProps.headingLevel` to use the shared `HeadingLevel` type.
- **Non-text contrast fixes (`PLT-105`, `ENG-006` §8, §20.3; audit `A-06`, `A-12`, `A-13`, `A-40`):**
  - `PlannerGrid` (`A-06`): selected-cell ring now uses a two-tone inset ring (`border.selected` + `bg.canvas` gap) reaching ≥3:1 across all seven cell bands (`empty`, `low`, `mid`, `high`, `over`, `closed`, `tentative`) in Light and Dark.
  - Field and choice controls (`A-12`): switched hover and open borders from `border.strong` (`1.47:1`/`1.69:1`) to `border.field-hover` (`5.69:1`/`5.89:1` on `bg.surface`) across `Field`, `Checkbox`, `Radio`, `Switch`, `Select`, `Combobox`, `MultiSelect`, `DurationField`, `DatePicker`, and `DateRangePicker`.
  - `DatePicker` & `DateRangePicker` (`A-13`): unified to a single `data-vulto-today` outline using `border.field-hover` (`5.69:1`/`5.50:1` on `bg.overlay`), and added a `Check` icon plus `border.selected` outline (`8.11:1`/`7.30:1` on `bg.overlay`) to active range presets.
  - Contrast & token parity guards (`A-12`, `A-40`): extended `component-contrast.test.ts` and added `browser-tests/non-text-contrast.run.tsx` for non-text state indicators (≥3:1), and added the `motion/spin` parity test in `fidelity.test.ts`.
- **New in 0.2.0, no migration needed (`PLT-104`, `ENG-006` §19.7):**
  - `Combobox`, `MultiSelect`, `PlannerGrid`: renamed `isLoading` to `isPending`, `loadingRows` to `loadingRowCount`, and `emptyState` to `renderEmptyState()`; `loadingLabel` now takes the thing only (e.g. `"people"`, not `"Loading people"`).
  - `PlannerGrid`: exported `plannerCellKey` and `parsePlannerCellKey` from `@vps/ui` with colon-safe encoding.
  - Icons: replaced `LucideIcon` in public props (`EmptyState`, `Sidebar`, `DisplayOptions`, and other icon-accepting components) with the branded `RegistryIcon` type exported from `@vps/ui`.

- **Dark `color/data/util/mid` (`PLT-94`):** updated Dark `data/util/mid` from `blue.450` (`#4A6BD7`) to `blue.500` (`#3557CC`) so `text.primary` meets 4.5:1 contrast (`5.11:1` Dark, `4.83:1` Light), and switched `PlannerGrid` 50–89% cells and swatches back to `data.util.mid` + `text.primary`.
- **`ViewToolbar` and `GroupedList` bulk bar (`PLT-94`):** replaced hand-rolled `role="toolbar"` containers with React Aria `Toolbar` for roving focus and `ArrowLeft`/`ArrowRight` keyboard navigation; `GroupedList` now computes `"all"` selection count from data/children rather than DOM rows.
- **`AppShell` (`PLT-94`):** keeps a single mounted sidebar instance across the `800px` collapse threshold so local state and scroll position survive viewport resizing.
- **Persistent announcer (`PLT-94`):** clears stale messages when the announcing `Announcement` component unmounts and queues same-tick announcements sequentially instead of dropping earlier ones.

- **`DatePicker` and `DateRangePicker` (`PLT-99`):** segmented date and date-range inputs paired
  with Monday-first calendar popovers using `BusinessDate` (`YYYY-MM-DD`) and `{ start, end }`
  values, supporting `minValue`, `maxValue`, `isDateUnavailable`, `holidays` and `isNonWorkingDay`
  non-colour cues with accessible descriptions, `DateRangePicker` `presets`, `"sm" | "md"`
  sizes, and modal-layer overlay coordination.
- **`Combobox` (`PLT-98`):** searchable single-selection picker (`items`, `selectedKey`,
  `defaultSelectedKey`, `onSelectionChange`, `inputValue`, `onInputChange`, `isPending`,
  `loadingLabel`, `renderEmptyState`) with plain-text, person (`Avatar` + name + optional email), and project
  (categorical colour mark + name) item variants, clear button, second-Escape clear,
  `LoadingState`/`EmptyState` popover states, and polite result-count announcements.
- **`MultiSelect` (`PLT-98`):** searchable multi-selection picker (`selectedKeys`,
  `defaultSelectedKeys`, `onSelectionChange(Set<string>)`) with removable `SelectionChip` pills
  (`Remove <name>`), `Backspace`-on-empty-input removal, and narrow-width `"+N"` chip overflow.
- **`DurationField` (`PLT-97`):** text input for durations accepting `1:30`,
  `1.5` (hours), `90m`, `1h 30m`, `2h`, and `0:45`, storing integer minutes (`value`,
  `defaultValue`, `onChange(minutes: number | null)`), formatting with `formatDuration` on blur,
  and supporting `min`, `max`, `isRequired`, `isDisabled`, `isReadOnly`, `isInvalid`,
  `errorMessage`, and `description`.
- **`SegmentedControl` (`PLT-97`):** single-select group of 2 to 5 segments (`items`, `selectedKey`,
  `defaultSelectedKey`, `onSelectionChange`, `size` `"sm" | "md"`, required `aria-label`), with
  arrow-key selection, `Home`/`End`, roving focus, optional icons, non-colour selected cue, and
  density-token sizing. Replaces the inline layout switcher in `DisplayOptions`.
- **`PercentSlider` (`PLT-97`):** 0 to 100 range slider (`label`, `description`, `value`,
  `defaultValue`, `onChange`, `onChangeEnd`, `step`, `isDisabled`) with a filled track, thumb,
  live-announced `<output>` readout, step 1 arrow keys, step 10 `PageUp`/`PageDown`, and `Home`/`End`.

- **`ObjectPage` and `ObjectPageSection` (`PLT-53`):** object page layout pattern with a centred
  reading column (max 760 px using `size/column/reading`), `type/reading` description
  and §15.3 spacing rhythm (title → description 8 px, description → first section 32 px, between
  sections 32 px, heading → content 12 px), and an inline-end complementary properties panel
  (`size.panel.properties`, 320 px) that hides cleanly via `isPanelOpen` while keeping the reading
  column centred, and stacks below the reading column below 720 px (`panelLayout="auto"`).
  Logical CSS properties only for RTL.
- **`PlannerGrid` (`PLT-95`):** Planner grid pattern with weekly columns (`size.cell.week`),
  sticky name column (`Avatar` + truncated name/subtitle) and sticky week capacity headers,
  dense rows (flat or grouped with counts, plus unfilled staffing-need rows and optional team
  totals), WCAG AA heat-map cells showing % of capacity, non-colour cues for tentative
  allocations (dashed border, diagonal hatch, `+%` text), over-capacity (1.5 px danger outline +
  alert icon), acknowledged over-capacity (check icon with outline retained), and closed weeks,
  roving keyboard focus (`Arrow` keys with RTL mirroring, `Home`/`End`, `PageUp`/`PageDown`,
  `Enter`/`Space` to open a non-modal detail popover, `Escape` to close and return focus), and
  skeleton loading state.
- **`ViewToolbar` (`PLT-51`, `PLT-35`):** view toolbar pattern for `PageHeader`'s `tabBarActions`
  slot, holding circle icon buttons for filter (menu or popover), display options, insights
  (`aria-pressed`), and side panel toggle (`aria-expanded` and `aria-controls` via `PanelToggle`). Collapses secondary toggles into a
  "More view options" overflow menu below `size.overlay.dialog-sm` (400 px) so narrow widths never
  overflow.
- **`DisplayOptions` (`PLT-51`, `PLT-35`):** Display options popover pattern with a minimal
  segmented List / Board layout switcher (`SegmentedControl`), grouping, sub-grouping,
  and ordering selects, boolean switches, and selectable display-property pills with a non-colour
  check cue.
- **`GroupedList` (`PLT-51`):** list with collapsible `GroupBand` headers (adding `ArrowLeft` /
  `ArrowRight` expand/collapse, mirrored in RTL), `ListRow`s with neutral current highlight, an
  inset bulk action bar with count, actions, and Clear button, arrow/Home/End traversal across
  both bands and rows, and polite selection announcements via the persistent live announcer.
- **`AppShell` and `AppShellSidebarToggle` (`PLT-50`):** application shell pattern with a
  skip-to-content link, docked sidebar navigation on `bg.canvas`, and an inset content panel
  (`space.8` inset, `radius.panel`, `border.subtle` hairline, `elevation.1`) holding an optional
  `PageHeader` and `main` landmark. Automatically collapses the sidebar into a modal overlay drawer
  below `size.nav.sidebar + size.overlay.dialog-md` (800 px) with logical CSS properties for RTL.
- **`PageHeader` (`PLT-50`):** two-bar page header pattern with a 44 px top bar (optional
  collapsed-sidebar toggle, labelled breadcrumb `nav` with `aria-current="page"`, favourite toggle
  with `aria-pressed`, `"…"` overflow menu, and inline-end actions) and an optional pill tab bar
  below it with no hairline (`ENG-006` §15.3).
- **Icons (`PLT-50`):** added `PanelLeft` and `Star` to the Lucide icon registry.
- **`useIsModalOpen` (`PLT-88`):** new hook backed by a global modal store
  (`Symbol.for("@vps/ui/modal-store")`) so controlled overlays and multiple React roots share one
  source of truth for open modals.
- **`ConfirmDialog` `onError` (`PLT-88`):** optional `onError?: (error: unknown) => void` callback
  to handle rejected `onAction` promises, thenables, or synchronous throws directly instead of the
  built-in error alert.
- **Generated numeric token constants (`PLT-91`):** the token build now emits internal numeric
  TypeScript constants (`px`, `ms`, and unitless numbers) alongside the CSS and string token files
  so `Popover`, `Tooltip`, `Menu`, `Table`, and `toastQueue` no longer parse `resolvedThemes` at
  runtime. Consumer bundles importing those components individually no longer pull `resolvedThemes`
  (~39 kB minified). The public `@vps/ui` API is unchanged.

### Changed

- **`DisplayOptions` default layouts and `SidebarSection` `HeadingLevel` (`PLT-108`, `ENG-006` §20.4; audit `A-38`):**
  - Removed the unimplemented `"timeline"` option from `defaultDisplayLayouts` (`DisplayOptions` now defaults to `List` and `Board`; custom layouts remain supported via the `layouts` prop).
  - Updated `SidebarSectionProps.headingLevel` to use the shared `HeadingLevel` type.
- **Non-text contrast fixes (`PLT-105`, `ENG-006` §8, §20.3; audit `A-06`, `A-12`, `A-13`, `A-40`):**
  - `PlannerGrid` (`A-06`): selected-cell ring now uses a two-tone inset ring (`border.selected` + `bg.canvas` gap) reaching ≥3:1 across all seven cell bands (`empty`, `low`, `mid`, `high`, `over`, `closed`, `tentative`) in Light and Dark.
  - Field and choice controls (`A-12`): switched hover and open borders from `border.strong` (`1.47:1`/`1.69:1`) to `border.field-hover` (`5.69:1`/`5.89:1` on `bg.surface`) across `Field`, `Checkbox`, `Radio`, `Switch`, `Select`, `Combobox`, `MultiSelect`, `DurationField`, `DatePicker`, and `DateRangePicker`.
  - `DatePicker` & `DateRangePicker` (`A-13`): unified to a single `data-vulto-today` outline using `border.field-hover` (`5.69:1`/`5.50:1` on `bg.overlay`), and added a `Check` icon plus `border.selected` outline (`8.11:1`/`7.30:1` on `bg.overlay`) to active range presets.
  - Contrast & token parity guards (`A-12`, `A-40`): extended `component-contrast.test.ts` and added `browser-tests/non-text-contrast.run.tsx` for non-text state indicators (≥3:1), and added the `motion/spin` parity test in `fidelity.test.ts`.
- **New in 0.2.0, no migration needed (`PLT-104`, `ENG-006` §19.7):**
  - `Combobox`, `MultiSelect`, `PlannerGrid`: renamed `isLoading` to `isPending`, `loadingRows` to `loadingRowCount`, and `emptyState` to `renderEmptyState()`; `loadingLabel` now takes the thing only (e.g. `"people"`, not `"Loading people"`).
  - `PlannerGrid`: exported `plannerCellKey` and `parsePlannerCellKey` from `@vps/ui` with colon-safe encoding.
  - Icons: replaced `LucideIcon` in public props (`EmptyState`, `Sidebar`, `DisplayOptions`, and other icon-accepting components) with the branded `RegistryIcon` type exported from `@vps/ui`. (behaviour)

- **`ConfirmDialog` error handling (`PLT-88`, behaviour change):** rejected or thrown `onAction`
  calls no longer raise an unhandled rejection. The dialog stays open, clears `isPending` (re-enabling
  Cancel and Escape), and renders a danger `InlineAlert` with `raisedBy="action"` (`role="alert"`)
  unless `onError` is provided.
- **Overlay coordination and `Tooltip` exit (`PLT-88`, behaviour change):** `Dialog`,
  `CommandPalette`, `PeekPanel`, `useCommandPaletteShortcut`, and uncontrolled overlays coordinate
  through the shared global modal store (removing hardcoded `data-ismodal` attributes and deriving
  `document.documentElement[data-modal-open]` from the store). `Tooltip` now guards against stalled
  exit animations under heavy CPU load.
- **Toast announcements and pause (`PLT-88`, behaviour change):** `ToastRegion` now announces
  toasts only as they become visible (never while queued behind `maxVisible`), in append-only order
  inside its polite `role="log"` region, and pauses newly mounted toasts when the region is already
  hovered or focused via the queue's `pauseAll()`.
- **Persistent polite announcer (`PLT-91`, behaviour change):** `LoadingState`'s `Announcement`
  now reuses one persistent polite live region (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`, `data-live-announcer="true"`) mounted once on `document.body` by
  `VultoProvider` (or ref-counted on demand when rendered without `VultoProvider`), instead of
  mounting a new live region per message. Repeated identical messages clear and insert a fresh
  child node so screen readers announce them again.

### Fixed

- **`Combobox` and `MultiSelect` inside modals (`PLT-102`):** `ComboboxAnnouncer` now uses `useCoverableOpenState` instead of `useIsModalOpen()`, so popovers stay open inside their own `Dialog` while still closing when a modal opens above their layer.
- **`Combobox`, `MultiSelect`, and chip button focus indicators (`PLT-102`):** wrapped `Combobox` and `MultiSelect` field boxes in React Aria `Group` with `.vps-control[data-focus-within]`, and added `:hover`, `:active`, and `:focus-visible` rules for `MultiSelect` chip remove buttons and the `"+N"` overflow button.

### Internal

- **Bundle size budgets (`PLT-89`, `PLT-91`):** added `packages/ui/size-limit.json` and `pnpm size`
  budget enforcement; updated recorded baselines for `PLT-91`.
- **Token build docs (`PLT-90`):** prefixed commands in `packages/ui/tokens/README.md` with
  `mise exec --`.

## 0.1.0

First versioned release of the Vulto Design System (`packages/ui`) for the prototype to consume.

### Tokens and styling

- **Design tokens (`ENG-006` r20):** semantic colour, typography, spacing, sizing, radius, border,
  elevation, and motion tokens exported as CSS custom properties and JS constants.
- **Single stylesheet (`@vps/ui/styles.css`):** holds all token definitions and component styles
  in a fixed cascade order; import once at the app root before app styles.
- **Themes and density:** controlled via `data-theme="light" | "dark"` and
  `data-density="comfortable" | "compact"` on the root element.

### Components (C01 to C03)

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
