// Group band (Linear ENG-006 §5, §13.4, §14.2, §15.3; ADR-013; PLT-69): a rounded band that
// heads a group of rows. It is a GridListSection, not a Disclosure, so the rows stay in the
// list's one grid: arrow keys, Home and End, and Shift range selection run across groups. A
// Disclosure would need its panel inside the band, and rows must be direct children of the
// grid. The band's button is wired as a disclosure by hand: aria-expanded, and aria-controls
// pointing at the group of rows. It is sticky at the top of a list that scrolls, if asked.
import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  Button as AriaButton,
  GridListHeader,
  GridListSection,
  Heading,
  useLocale,
} from "react-aria-components";
import { ChevronDown, ChevronRight, Icon } from "../icons";
import type { HeadingLevel } from "../types";
import { useControlledState } from "./internal/useControlledState";

export interface GroupBandProps {
  /** The group's name: "In progress". It is the toggle's accessible name, with the count. */
  label: string;
  /** How many rows the group holds, in muted text after the label. Counts the hidden rows too. */
  count?: number;
  /** A status glyph or an icon before the label. It is decoration: the label names the group. */
  glyph?: ReactNode;
  /** Controlled: whether the group's rows are shown. */
  isExpanded?: boolean;
  /** Uncontrolled: whether the group starts open. It does, unless this is false. */
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Keeps the band at the top of the list while its rows scroll past. */
  isSticky?: boolean;
  /** The heading level of the label. A list sits below the page's h1 and h2, so it is 3. */
  headingLevel?: HeadingLevel;
  /** The group's `ListRow`s. */
  children?: ReactNode;
}

/** What a band shows. The table's group rows use it too (PLT-137). */
export function GroupBandContent({
  label,
  count,
  glyph,
}: Pick<GroupBandProps, "label" | "count" | "glyph">) {
  return (
    <>
      <span className="vps-group-band__chevron" aria-hidden="true">
        <span className="vps-group-band__chevron-down">
          <Icon icon={ChevronDown} size="sm" color="inherit" />
        </span>
        <span className="vps-group-band__chevron-right">
          <Icon icon={ChevronRight} size="sm" color="inherit" />
        </span>
      </span>
      {glyph ? (
        <span className="vps-group-band__glyph" aria-hidden="true">
          {glyph}
        </span>
      ) : null}
      <span className="vps-group-band__label">{label}</span>
      {count === undefined ? null : (
        <span className="vps-group-band__count">{count}</span>
      )}
    </>
  );
}

/** Collapsible group header band showing a label, item count, and optional actions. */
export function GroupBand({
  label,
  count,
  glyph,
  isExpanded,
  defaultExpanded = true,
  onExpandedChange,
  isSticky = false,
  headingLevel = 3,
  children,
}: GroupBandProps) {
  const { direction } = useLocale();
  const [open, setOpen] = useControlledState(
    isExpanded,
    defaultExpanded,
    onExpandedChange,
  );
  const rowsId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const keepFocus = useRef(false);
  // Closing a band removes the row the list had focused, and the list then takes
  // focus itself. Give it back to the band so Enter and Space can toggle again,
  // without stealing focus if the user already navigated to another band or row.
  useEffect(() => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        active === buttonRef.current ||
        active.getAttribute("role") === "grid"
      ) {
        buttonRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const toggle = () => {
    keepFocus.current = true;
    setOpen(!open);
  };
  const handleKeyDown = (event: {
    key: string;
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => {
    const isRtl = direction === "rtl";
    const collapseKey = isRtl ? "ArrowRight" : "ArrowLeft";
    const expandKey = isRtl ? "ArrowLeft" : "ArrowRight";
    if (event.key === collapseKey && open) {
      event.preventDefault();
      event.stopPropagation();
      toggle();
    } else if (event.key === expandKey && !open) {
      event.preventDefault();
      event.stopPropagation();
      toggle();
    }
  };
  return (
    <GridListSection
      className="vps-group-band__group"
      data-expanded={open ? "" : undefined}
      data-sticky={isSticky ? "" : undefined}
      render={(props) => <div {...props} id={rowsId} />}
    >
      <GridListHeader className="vps-group-band__header">
        <Heading level={headingLevel} className="vps-group-band__heading">
          <AriaButton
            ref={buttonRef}
            className="vps-group-band"
            aria-expanded={open}
            aria-controls={rowsId}
            onPress={toggle}
            onKeyDown={handleKeyDown}
            // The list pulls focus back to a row when a child of the grid takes
            // it; keeping the event here lets the band hold focus for Tab and Enter.
            onFocus={(event) => event.stopPropagation()}
          >
            <GroupBandContent label={label} count={count} glyph={glyph} />
          </AriaButton>
        </Heading>
      </GridListHeader>
      {open ? children : null}
    </GridListSection>
  );
}
