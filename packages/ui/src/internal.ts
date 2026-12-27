// @vps/ui/internal: what the docs site and the tests need and the product must not use
// (Linear PLT-85). Only apps/docs may import it (dependency-cruiser, internal-docs-only).
// Nothing here is a promise: it changes with the components.
export {
  contrastPairs,
  contrastRatio,
  exemptContrastPairs,
  luminance,
  markContrastMinimum,
  textContrastMinimum,
} from "./contrast";
export type { ContrastPair } from "./contrast";
export { resolvedDensities, resolvedThemes } from "./tokens/generated/resolved";
export { defaultIconColor, defaultIconSize } from "./icons/Icon";
export { iconSources } from "./icons/sources";
export { priorityBars, priorityColors } from "./glyphs/PriorityIcon";
export { taskStatusColors } from "./glyphs/TaskStatusIcon";

// Static surfaces, to draw an overlay's content in the page, and the bare popover.
export { DialogSurface, dialogSizes, defaultDialogSize } from "./components/Dialog";
export type { DialogSurfaceProps } from "./components/Dialog";
export {
  Popover,
  PopoverSurface,
  popoverOffset,
  submenuAlignment,
} from "./components/Popover";
export type { PopoverProps } from "./components/Popover";
export { ToastSurface } from "./components/Toast";
export type { ToastSurfaceProps } from "./components/Toast";
export { OpenTooltips } from "./components/OpenTooltips";
export {
  TooltipContent,
  tooltipCloseDelay,
  tooltipOpenDelay,
} from "./components/Tooltip";

export {
  avatarColor,
  avatarColorCount,
  avatarInitials,
  avatarLetters,
  avatarSizes,
  defaultAvatarGroupMax,
  defaultAvatarSize,
  defaultOverflowLabel,
  overflowText,
} from "./components/Avatar";
export { boardCardDescription, boardColumnName } from "./components/Board";
export {
  buttonSizes,
  buttonVariants,
  defaultButtonSize,
  defaultButtonVariant,
} from "./components/Button";
export { CheckboxMark } from "./components/Checkbox";
export { currentDate, noDateText } from "./components/businessDate";
export {
  calloutIcons,
  calloutRole,
  calloutTones,
  calloutToneWords,
  defaultCalloutTone,
} from "./components/calloutTone";
export { defaultEmptyMessage } from "./components/CommandPalette";
export {
  commandPaletteShortcut,
  isAnotherModalOpen,
  isCommandPaletteShortcut,
} from "./components/commandPaletteShortcut";
export type { ShortcutEventLike } from "./components/commandPaletteShortcut";
export {
  dateChipName,
  dateChipSoonDays,
  dateChipTone,
  dateChipTones,
  formatChipDate,
} from "./components/DateChip";
export { formatDuration, parseDuration } from "./components/duration";
export type { DurationStyle } from "./components/duration";
export {
  buildHolidayMap,
  fromCalendarDate,
  orderDateRange,
  toCalendarDate,
} from "./components/datePickerShared";
export { defaultDetailsLabel, defaultRetryLabel } from "./components/ErrorState";
export { inboxItemName, inboxKeys } from "./components/InboxItem";
export { defaultLabelChipColor, labelChipColors } from "./components/LabelChip";
export { loadingShapes } from "./components/LoadingState";
export { loadingText } from "./components/loadingText";
export {
  computePlannerPercent,
  defaultPlannerGridLabels,
  derivePlannerCell,
  formatPlannerCellLabel,
  formatPlannerHours,
  getPlannerHeatBand,
  plannerCellKey,
  setPlannerCellRenderListener,
} from "./components/PlannerGrid";
export type { DerivedPlannerCell } from "./components/PlannerGrid";
export { submenuOpenDelay } from "./components/Menu";
export { peekKeys } from "./components/PeekPanel";
export { emptyValueMark, emptyValueName } from "./components/PropertyRow";
export {
  formatFullTime,
  formatRelativeTime,
  justNowText,
} from "./components/relativeTime";
export type { RelativeTimeOptions, RelativeTimeStyle } from "./components/relativeTime";
export {
  detectPlatform,
  parseShortcut,
  sequenceSeparator,
  shortcutName,
} from "./components/shortcut";
export type { Chord, ShortcutKey } from "./components/shortcut";
export { defaultLoadingRowCount } from "./components/Skeleton";
export { stateSizes } from "./components/StateBlock";
export { defaultStatusLabelTone, statusLabelTones } from "./components/StatusLabel";
export {
  defaultTableEmptyMessage,
  tableCheckColumnWidth,
  tableColumnMinWidth,
  tableFirstColumnWidth,
  tableLoadingText,
  tableNumberColumnWidth,
} from "./components/Table";
export { defaultToastMaxVisible, toastTimeout } from "./components/toastQueue";
export {
  Announcement,
  announcementSpacingMs,
  PersistentAnnouncerHost,
} from "./components/Announcement";
export { appShellCollapseWidth } from "./components/AppShell";
export { defaultDisplayLayouts, DisplayOptionsPanel } from "./components/DisplayOptions";
export { viewToolbarCollapseWidth } from "./components/ViewToolbar";
export { objectPageStackWidth } from "./components/ObjectPage";
export { usePlatform } from "./components/VultoProvider";
export {
  mentionParts,
  mentionQuery,
  movePicked,
  type PickedMention,
} from "./components/internal/mentions";
