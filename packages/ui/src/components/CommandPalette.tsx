// Command palette (Linear ENG-006 §5, §6, §7, §8, §14.3, §16; PRD-008 §5; ADR-013; PLT-66).
// A modal over a scrim: a search field, an optional context chip, and grouped results that
// filter as you type. Built on React Aria Components: ModalOverlay, Modal and Dialog trap
// focus, close on Escape and return focus to where it came from; Autocomplete and SearchField
// filter the Menu while focus stays in the field, and the arrow keys and Enter act on the
// results through virtual focus. The look and the anatomy are ours.
import {
  useCallback,
  useEffect,
  useRef,
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Autocomplete,
  Button as AriaButton,
  Dialog,
  Input,
  Modal,
  ModalOverlay,
  SearchField,
  useFilter,
  VisuallyHidden,
} from "react-aria-components";
import { Icon, Search, X } from "../icons";
import { Menu } from "./Menu";
import "./CommandPalette.css";
import "./SelectionChip.css";

/** The id an item reports in `onAction`. */
export type CommandPaletteKey = string | number;

export interface CommandPaletteProps {
  /** The palette's accessible name, for the dialog. It is not drawn. */
  label?: string;
  /** Controlled: whether the palette is open. */
  isOpen?: boolean;
  /** Uncontrolled: whether the palette starts open. */
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * The results: `MenuSection`s of `MenuItem`s, each with an optional icon and shortcut.
   * Sections whose items are all filtered out disappear, header included.
   */
  children: ReactNode;
  /** Hears every chosen item by its id, then the palette closes. */
  onAction?: (key: CommandPaletteKey) => void;
  /** Shown in the empty field. */
  placeholder?: string;
  /** The field's accessible name. */
  searchLabel?: string;
  /** The result list's accessible name. */
  resultsLabel?: string;
  /**
   * The text of the context chip before the field, such as "in this task". The chip is
   * shown while this is set. The page owns it: drop the value when `onRemoveContext` runs.
   */
  context?: string;
  /** Runs when the chip's button is pressed, or Backspace is pressed in an empty field. */
  onRemoveContext?: () => void;
  /** What the field holds when the palette opens, for docs. */
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** The empty-state sentence for a query. */
  emptyMessage?: (query: string) => string;
}

/** The sentence the empty state shows and the screen reader hears. */
export const defaultEmptyMessage = (query: string) => `No results for “${query}”`;

interface ContentProps extends Omit<
  CommandPaletteProps,
  "label" | "isOpen" | "defaultOpen" | "onOpenChange"
> {
  close: () => void;
}

/** Reports to the palette that the list is empty for as long as it is on screen. */
function EmptyResults({
  message,
  onShown,
}: {
  message: string;
  onShown: (shown: boolean) => void;
}) {
  useEffect(() => {
    onShown(true);
    return () => onShown(false);
  }, [onShown]);
  return <div className="vps-palette__empty">{message}</div>;
}

/**
 * Whether the element's content is taller than the element, so that it scrolls. Axe wants a
 * scrolling region to be reachable by the keyboard (scrollable-region-focusable), and the
 * results are reached by virtual focus, so the region is a tab stop only while it scrolls.
 */
function useIsScrollable(ref: RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false);
  // After every render, so a list that grows or shrinks is measured even where the browser
  // pauses resize observers (a page in the background).
  useLayoutEffect(() => {
    const element = ref.current;
    if (element) setScrolls(element.scrollHeight > element.clientHeight);
  });
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setScrolls(element.scrollHeight > element.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref]);
  return scrolls;
}

/** The context chip: the PLT-61 selection chip's pill, with its own remove button. */
function ContextChip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <span className="vps-selection-chip vps-palette__chip" data-shape="pill">
      <span className="vps-selection-chip__label">{text}</span>
      <AriaButton
        className="vps-selection-chip__remove"
        aria-label={`Remove context: ${text}`}
        onPress={onRemove}
      >
        <Icon icon={X} size="sm" color="inherit" />
      </AriaButton>
    </span>
  );
}

function Content({
  children,
  onAction,
  placeholder = "Search or run a command",
  searchLabel = "Search commands",
  resultsLabel = "Results",
  context,
  onRemoveContext,
  defaultQuery = "",
  onQueryChange,
  emptyMessage = defaultEmptyMessage,
  close,
}: ContentProps) {
  const [query, setQuery] = useState(defaultQuery);
  const [isEmpty, setEmpty] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const resultsScroll = useIsScrollable(results);
  // Contains, ignoring case and accents, as the field filters (ENG-006 gives no other rule).
  const { contains } = useFilter({ sensitivity: "base" });
  const message = emptyMessage(query);
  const showEmpty = useCallback((shown: boolean) => setEmpty(shown), []);

  const removeContext = () => {
    onRemoveContext?.();
    // The chip's button goes with the chip, so focus goes back to the field.
    input.current?.focus();
  };

  return (
    <Autocomplete
      inputValue={query}
      onInputChange={(value) => {
        setQuery(value);
        onQueryChange?.(value);
      }}
      filter={(text, value) => contains(text, value)}
    >
      <div className="vps-palette__bar">
        <span className="vps-palette__search-icon" aria-hidden="true">
          <Icon icon={Search} size="md" color="inherit" />
        </span>
        {context ? <ContextChip text={context} onRemove={removeContext} /> : null}
        <SearchField autoFocus aria-label={searchLabel} className="vps-palette__field">
          <Input
            ref={input}
            className="vps-palette__input"
            placeholder={placeholder}
            onKeyDown={(event) => {
              // Backspace in an empty field takes back the last thing typed: the chip.
              if (event.key === "Backspace" && query === "" && context) {
                onRemoveContext?.();
              }
            }}
          />
        </SearchField>
      </div>
      <div
        ref={results}
        className="vps-palette__results"
        tabIndex={resultsScroll ? 0 : undefined}
      >
        <Menu
          aria-label={resultsLabel}
          onAction={(key) => {
            onAction?.(key);
            close();
          }}
          renderEmptyState={() => <EmptyResults message={message} onShown={showEmpty} />}
        >
          {children}
        </Menu>
      </div>
      {/* The live region is always in the page, so a change in it is announced. The visible
          empty state is inside the menu, where a screen reader does not browse to it. */}
      <VisuallyHidden>
        <div role="status">{isEmpty ? message : ""}</div>
      </VisuallyHidden>
    </Autocomplete>
  );
}

/**
 * The command palette: an opaque panel over `bg.scrim`, width `size.overlay.palette`, near
 * the top of the window. Focus moves into the field when it opens, stays inside while it is
 * open, and returns to the control that opened it when it closes; Escape closes it, and so
 * does a press on the scrim. The panel and the scrim fade within `motion.fast`.
 */
export function CommandPalette({
  label = "Command palette",
  isOpen,
  defaultOpen,
  onOpenChange,
  ...content
}: CommandPaletteProps) {
  return (
    <ModalOverlay
      isOpen={isOpen}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      isDismissable
      className="vps-palette__overlay"
    >
      <Modal className="vps-palette">
        <Dialog aria-label={label} className="vps-palette__dialog">
          {({ close }) => <Content {...content} close={close} />}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
