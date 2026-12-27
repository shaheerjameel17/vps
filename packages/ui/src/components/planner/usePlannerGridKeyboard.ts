// Roving focus, event delegation and keyboard navigation hook for PlannerGrid
// (PLT-95, PLT-111, A-15, A-18, A-34, A-35).
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { Key } from "../../types";
import { handleRowKeys } from "../rowKeys";
import { plannerCellKey, totalNavKey } from "./plannerMath";
import { weekPageStep, type IndexedRow, type NavRow, type PlannerWeek } from "./types";

export function usePlannerGridKeyboard(params: {
  gridRef: React.RefObject<HTMLDivElement | null>;
  isRtl: boolean;
  navRows: readonly NavRow[];
  flatRows: readonly IndexedRow[];
  weeks: readonly PlannerWeek[];
  cellPositionByKey: ReadonlyMap<
    Key,
    { navIndex: number; dataIndex: number; colIdx: number }
  >;
  currentSelectedKey: Key | null;
  openCellKey: Key | null;
  setOpenCellKey: React.Dispatch<React.SetStateAction<Key | null>>;
  selectCell: (key: Key | null) => void;
  onFocusedKeyChange?: (key: Key | null) => void;
}) {
  const {
    isRtl,
    navRows,
    flatRows,
    weeks,
    cellPositionByKey,
    currentSelectedKey,
    openCellKey,
    setOpenCellKey,
    selectCell,
    onFocusedKeyChange,
  } = params;

  const cellRefs = useRef<Map<Key, HTMLDivElement>>(new Map());
  const activeTriggerRef = useRef<HTMLDivElement | null>(null);
  // null before any user interaction so the initial tab stop respects selectedKey / defaultSelectedKey (A-34).
  const [focusPos, setFocusPos] = useState<{ row: number; col: number } | null>(null);

  const activeFocusPos = useMemo(() => {
    if (focusPos !== null) {
      return {
        row: navRows.length > 0 ? Math.min(focusPos.row, navRows.length - 1) : 0,
        col: weeks.length > 0 ? Math.min(focusPos.col, weeks.length - 1) : 0,
      };
    }
    if (currentSelectedKey) {
      const match = cellPositionByKey.get(currentSelectedKey);
      if (match) return { row: match.navIndex, col: match.colIdx };
    }
    const firstData = flatRows[0];
    return firstData ? { row: firstData.navIndex, col: 0 } : { row: 0, col: 0 };
  }, [
    focusPos,
    navRows.length,
    weeks.length,
    currentSelectedKey,
    cellPositionByKey,
    flatRows,
  ]);

  const activeFocusRef = useRef(activeFocusPos);
  useLayoutEffect(() => {
    activeFocusRef.current = activeFocusPos;
  });

  // Skip setFocusPos when the position is unchanged to prevent duplicate full-grid renders (A-18).
  const updateFocusPos = useCallback((row: number, col: number) => {
    setFocusPos((prev) => {
      const current = prev ?? activeFocusRef.current;
      if (prev !== null && prev.row === row && prev.col === col) return prev;
      if (prev === null && current.row === row && current.col === col) return prev;
      return { row, col };
    });
  }, []);

  const registerCellRef = useCallback((key: Key, node: HTMLDivElement | null) => {
    if (node) {
      cellRefs.current.set(key, node);
    } else {
      cellRefs.current.delete(key);
    }
  }, []);

  const focusNavAt = useCallback(
    (navIdx: number, colIdx: number) => {
      const targetRow = navRows[navIdx];
      if (!targetRow) return;
      updateFocusPos(navIdx, colIdx);

      let key: Key | null = null;
      if (targetRow.kind === "group") {
        key = targetRow.groupKey;
      } else if (targetRow.kind === "data") {
        const week = weeks[colIdx];
        if (!week) return;
        key = plannerCellKey(targetRow.row.id, week.id);
      } else if (targetRow.kind === "totals") {
        const week = weeks[colIdx];
        if (!week) return;
        key = totalNavKey(week.id);
      }

      if (key) {
        const node = cellRefs.current.get(key);
        if (node) {
          node.focus();
          node.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        }
      }
    },
    [navRows, weeks, updateFocusPos],
  );

  const openPopoverFor = useCallback(
    (navIdx: number, colIdx: number, key: Key) => {
      updateFocusPos(navIdx, colIdx);
      selectCell(key);
      activeTriggerRef.current = cellRefs.current.get(key) ?? null;
      setOpenCellKey((prev) => (prev === key ? null : key));
    },
    [selectCell, updateFocusPos, setOpenCellKey],
  );

  const closePopoverAndReturnFocus = useCallback(
    (returnKey: Key | null) => {
      setOpenCellKey(null);
      if (returnKey) {
        const node = cellRefs.current.get(returnKey);
        if (node) queueMicrotask(() => node.focus());
      }
    },
    [setOpenCellKey],
  );

  const handleGridClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      const key = cellEl.dataset.cellKey;
      if (!Number.isInteger(navIdx) || !key) return;
      if (kind === "data" && Number.isInteger(colIdx)) {
        openPopoverFor(navIdx, colIdx, key);
      } else {
        updateFocusPos(navIdx, kind === "group" ? activeFocusRef.current.col : colIdx);
      }
    },
    [openPopoverFor, updateFocusPos],
  );

  const focusedKeyRef = useRef<Key | null>(null);
  const reportFocusedKey = useCallback(
    (key: Key | null) => {
      if (key === focusedKeyRef.current) return;
      focusedKeyRef.current = key;
      onFocusedKeyChange?.(key);
    },
    [onFocusedKeyChange],
  );

  const handleGridBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) reportFocusedKey(null);
    },
    [reportFocusedKey],
  );

  const handleGridFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      reportFocusedKey(kind === "data" ? (cellEl.dataset.cellKey ?? null) : null);
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      if (!Number.isInteger(navIdx)) return;
      if (kind === "group") {
        updateFocusPos(navIdx, activeFocusRef.current.col);
      } else if (Number.isInteger(colIdx)) {
        updateFocusPos(navIdx, colIdx);
      }
    },
    [updateFocusPos, reportFocusedKey],
  );

  // J and K move like Down and Up. X selects the focused cell, or clears it, and opens nothing.
  const handleGridKeyDownCapture = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) =>
      handleRowKeys(event, (target) => {
        const key = target.closest<HTMLElement>("[data-cell-kind='data']")?.dataset
          .cellKey;
        if (key === undefined) return false;
        selectCell(key === currentSelectedKey ? null : key);
        return true;
      }),
    [currentSelectedKey, selectCell],
  );

  const handleGridKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.altKey) return;
      const cellEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-planner-cell]",
      );
      if (!cellEl) return;
      const kind = cellEl.dataset.cellKind;
      const navIdx = Number(cellEl.dataset.navRow);
      const colIdx = Number(cellEl.dataset.navCol);
      const key = cellEl.dataset.cellKey;
      if (!Number.isInteger(navIdx)) return;

      const lastRow = navRows.length - 1;
      const lastCol = weeks.length - 1;
      if (lastRow < 0 || lastCol < 0) return;

      const isGroup = kind === "group";
      const effectiveCol = isGroup ? activeFocusRef.current.col : colIdx;
      const rtl = isRtl;

      switch (event.key) {
        case "ArrowRight": {
          event.preventDefault();
          if (isGroup) return;
          const delta = rtl ? -1 : 1;
          focusNavAt(navIdx, Math.max(0, Math.min(lastCol, colIdx + delta)));
          return;
        }
        case "ArrowLeft": {
          event.preventDefault();
          if (isGroup) return;
          const delta = rtl ? 1 : -1;
          focusNavAt(navIdx, Math.max(0, Math.min(lastCol, colIdx + delta)));
          return;
        }
        case "ArrowDown": {
          event.preventDefault();
          focusNavAt(Math.min(lastRow, navIdx + 1), effectiveCol);
          return;
        }
        case "ArrowUp": {
          event.preventDefault();
          focusNavAt(Math.max(0, navIdx - 1), effectiveCol);
          return;
        }
        case "Home": {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            focusNavAt(0, 0);
          } else if (!isGroup) {
            focusNavAt(navIdx, 0);
          }
          return;
        }
        case "End": {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            focusNavAt(lastRow, lastCol);
          } else if (!isGroup) {
            focusNavAt(navIdx, lastCol);
          }
          return;
        }
        case "PageDown": {
          event.preventDefault();
          if (isGroup) return;
          focusNavAt(navIdx, Math.min(lastCol, colIdx + weekPageStep));
          return;
        }
        case "PageUp": {
          event.preventDefault();
          if (isGroup) return;
          focusNavAt(navIdx, Math.max(0, colIdx - weekPageStep));
          return;
        }
        case "Enter":
        case " ": {
          if (kind === "data" && key) {
            event.preventDefault();
            openPopoverFor(navIdx, colIdx, key);
          }
          return;
        }
        case "Escape": {
          if (openCellKey !== null) {
            event.preventDefault();
            closePopoverAndReturnFocus(key ?? openCellKey);
          }
          return;
        }
        default:
          return;
      }
    },
    [
      isRtl,
      navRows.length,
      weeks.length,
      focusNavAt,
      openPopoverFor,
      openCellKey,
      closePopoverAndReturnFocus,
    ],
  );

  return {
    activeTriggerRef,
    clampedFocusRow: activeFocusPos.row,
    clampedFocusCol: activeFocusPos.col,
    registerCellRef,
    closePopoverAndReturnFocus,
    handleGridClick,
    handleGridFocus,
    handleGridBlur,
    handleGridKeyDownCapture,
    handleGridKeyDown,
  };
}
