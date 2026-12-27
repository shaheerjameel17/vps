// Shared anatomy for Combobox and MultiSelect (Linear ENG-006 §6, §19.2, §19.5, §19.7;
// ADR-013; PLT-98). Keeps the popover, list, item variants (text, person, project),
// loading/empty states, and polite result-count announcements in one place.
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ComboBoxStateContext, ListBoxItem, VisuallyHidden } from "react-aria-components";
import { Check, Icon, Search } from "../icons";
import type { RegistryIcon } from "../icons/Icon";
import type { Key } from "../types";
import { Announcement } from "./Announcement";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";
import { ListBoxPopover } from "./internal/ListBoxPopover";
import type { LabelChipColor } from "./LabelChip";
import { LoadingState } from "./LoadingState";
import { useCoverableOpenState } from "./modalLayer";
import { Spinner } from "./Spinner";

export type ComboboxItemVariant = "text" | "person" | "project";

export interface ComboboxItem {
  /** Unique string identifier. */
  id: Key;
  /** Primary display text (and filter/type-ahead text). */
  label: string;
  /** Item anatomy: plain text (default), person (Avatar + name + optional email), or project (colour mark + name). */
  variant?: ComboboxItemVariant;
  /** Optional leading 16 px icon for plain-text items. */
  icon?: RegistryIcon;
  /** Photo URL for `variant: "person"`. */
  avatarSrc?: string;
  /** Optional email address for `variant: "person"`. */
  email?: string;
  /** Categorical colour key for `variant: "project"`. */
  color?: LabelChipColor;
  isDisabled?: boolean;
}

export function itemTextValue(item: ComboboxItem): string {
  return item.email ? `${item.label} ${item.email}` : item.label;
}

export function ComboboxItemContent({
  item,
  isSelected,
}: {
  item: ComboboxItem;
  isSelected: boolean;
}) {
  const variant = item.variant ?? "text";
  return (
    <>
      {variant === "person" ? (
        <span className="vps-combobox__leading">
          <Avatar name={item.label} src={item.avatarSrc} size="sm" decorative />
        </span>
      ) : variant === "project" ? (
        <span
          className="vps-combobox__project-mark"
          data-color={item.color ?? "neutral"}
          aria-hidden="true"
        />
      ) : item.icon ? (
        <span className="vps-combobox__icon">
          <Icon icon={item.icon} size="md" color="inherit" />
        </span>
      ) : null}
      <span className="vps-combobox__item-main">
        <span className="vps-combobox__item-label">{item.label}</span>
        {variant === "person" && item.email ? (
          <span className="vps-combobox__item-email">{item.email}</span>
        ) : null}
      </span>
      {isSelected ? (
        <span className="vps-combobox__item-check" aria-hidden="true">
          <Icon icon={Check} size="md" color="inherit" />
        </span>
      ) : null}
    </>
  );
}

/**
 * Announces the current result count politely through the persistent live region whenever
 * the popover is open and not loading (ENG-006 §19.5), and closes the popover when a
 * modal opens above its layer (ENG-006 §19.4).
 */
export function ComboboxAnnouncer({
  isPending,
  loadingLabel = "options",
}: {
  isPending?: boolean;
  loadingLabel?: string;
}) {
  const state = useContext(ComboBoxStateContext);
  const [, , covered] = useCoverableOpenState(undefined, false, undefined);

  useEffect(() => {
    if (covered && state?.isOpen) {
      state.close();
    }
  }, [covered, state]);

  if (!state || !state.isOpen) return null;
  if (isPending) {
    return <Announcement text={`Loading ${loadingLabel}`} />;
  }
  const count = state.collection.size;
  const text =
    count === 0
      ? "No results"
      : count === 1
        ? "1 result available"
        : `${count} results available`;
  return <Announcement text={text} />;
}

/** The label of the chosen item, remembered while an async search leaves the item out. */
export function useChosenLabel(items: readonly ComboboxItem[], key: Key | null): string {
  const found = key === null ? undefined : items.find((item) => item.id === key)?.label;
  const [seen, setSeen] = useState({ key, label: found ?? "" });
  if (found !== undefined && (seen.key !== key || seen.label !== found)) {
    setSeen({ key, label: found });
  }
  return found ?? (key !== null && seen.key === key ? seen.label : "");
}

/**
 * Highlights the first item that can be chosen while the text filters the list, so Enter picks
 * it (PLT-149). React Aria drops the highlight on every change of the text; this puts it back.
 * Where several can be chosen, Enter on a chosen item would remove it, so those are passed over
 * (PLT-167).
 */
export function ComboboxFirstMatch({ chosenLabel }: { chosenLabel: string }) {
  const state = useContext(ComboBoxStateContext);
  const wasOpen = useRef(false);

  useEffect(() => {
    const isOpening = state?.isOpen && !wasOpen.current;
    wasOpen.current = state?.isOpen ?? false;
    if (!state?.isOpen) return;
    if (state.inputValue === "" || state.inputValue === chosenLabel) return;
    const { selectionManager, collection } = state;
    const isChosen = (key: string | number) =>
      selectionManager.selectionMode === "multiple" && selectionManager.isSelected(key);
    const focused = selectionManager.focusedKey;
    // A list that opens highlights a chosen item by itself.
    if (focused !== null && !(isOpening && isChosen(focused))) return;
    const first = [...collection.getKeys()].find(
      (key) => selectionManager.canSelectItem(key) && !isChosen(key),
    );
    if (first !== undefined || focused !== null)
      selectionManager.setFocusedKey(first ?? null);
  });

  return null;
}

export function ComboboxPopoverList({
  items,
  isOpen,
  onOpenChange,
  isPending,
  loadingLabel = "options",
  renderEmptyState,
  hint,
}: {
  items: readonly ComboboxItem[];
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  isPending?: boolean;
  loadingLabel?: string;
  renderEmptyState?: () => ReactNode;
  hint?: string;
}) {
  return (
    <ListBoxPopover<ComboboxItem>
      popoverClassName="vps-combobox__popover"
      listClassName="vps-combobox__list"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      beforeList={
        <>
          {hint ? (
            <div className="vps-combobox__hint" role="note">
              {hint}
            </div>
          ) : null}
          {isPending && items.length > 0 ? (
            <div className="vps-combobox__loading-bar">
              <Spinner size="sm" label={`Loading ${loadingLabel}`} />
            </div>
          ) : null}
        </>
      }
      renderEmptyState={() =>
        isPending ? (
          <div className="vps-combobox__empty">
            <VisuallyHidden>{`Loading ${loadingLabel}`}</VisuallyHidden>
            <LoadingState shape="list" label={loadingLabel} />
          </div>
        ) : (
          <div className="vps-combobox__empty">
            {renderEmptyState ? (
              renderEmptyState()
            ) : (
              <EmptyState
                size="inline"
                icon={Search}
                title="No results"
                description="Try a different search."
              />
            )}
          </div>
        )
      }
    >
      {(item) => (
        <ListBoxItem
          id={item.id}
          textValue={item.label}
          isDisabled={item.isDisabled}
          className="vps-combobox__item"
        >
          {({ isSelected }) => (
            <ComboboxItemContent item={item} isSelected={isSelected} />
          )}
        </ListBoxItem>
      )}
    </ListBoxPopover>
  );
}
