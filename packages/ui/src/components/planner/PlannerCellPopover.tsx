// Shared non-modal detail popover for PlannerGrid (ADR-013, ENG-006 §14.3; PLT-111, A-35).
import { useId, type ReactNode, type RefObject } from "react";
import { Dialog as AriaDialog, Popover as AriaPopover } from "react-aria-components";
import { X } from "../../icons";
import type { DayMark, Key } from "../../types";
import { Button, IconButton } from "../Button";
import { formatWeekdayDate } from "../dayMarks";
import { LabelChip } from "../LabelChip";
import { popoverOffset } from "../Popover";
import { StatusLabel } from "../StatusLabel";
import { useVultoLocale } from "../VultoProvider";
import {
  derivePlannerCell,
  formatPlannerHours,
  resolvePopoverStatus,
} from "./plannerMath";
import type { PlannerCellContext, PlannerGridLabels } from "./types";

export function PlannerCellPopover({
  context,
  triggerRef,
  isOpen,
  onClose,
  onAction,
  actionLabel,
  closeDetailsLabel,
  allocationsLabel,
  labels,
  renderCellPopover,
}: {
  context: PlannerCellContext;
  triggerRef: RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  onClose: (returnKey: Key | null) => void;
  onAction?: (key: Key) => void;
  actionLabel: string;
  closeDetailsLabel: string;
  allocationsLabel: string;
  labels: PlannerGridLabels;
  renderCellPopover?: (context: PlannerCellContext) => ReactNode;
}) {
  return (
    <AriaPopover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose(context.cellKey);
      }}
      isNonModal
      offset={popoverOffset}
      placement="bottom start"
      className="vps-popover vps-planner__popover"
    >
      <AriaDialog
        aria-label={`${context.row.name}, ${context.week.label} ${labels.detailsLabel}`}
        className="vps-popover__dialog vps-planner__popover-dialog"
      >
        {renderCellPopover ? (
          renderCellPopover(context)
        ) : (
          <DefaultCellPopover
            context={context}
            onAction={onAction}
            actionLabel={actionLabel}
            closeDetailsLabel={closeDetailsLabel}
            allocationsLabel={allocationsLabel}
            labels={labels}
          />
        )}
      </AriaDialog>
    </AriaPopover>
  );
}

/** The days over capacity, or the closed days, each with its reason. */
function DayMarkList({ label, marks }: { label: string; marks?: readonly DayMark[] }) {
  const locale = useVultoLocale();
  const labelId = useId();
  if (!marks || marks.length === 0) return null;
  return (
    <div className="vps-planner__popover-days">
      <span id={labelId} className="vps-planner__popover-days-label">
        {label}
      </span>
      <ul className="vps-planner__popover-list" aria-labelledby={labelId}>
        {marks.map((mark) => (
          <li key={`${mark.date} ${mark.label}`} className="vps-planner__popover-item">
            <span>{formatWeekdayDate(mark.date, locale)}</span>
            <span className="vps-planner__popover-hours">{mark.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DefaultCellPopover({
  context,
  onAction,
  actionLabel,
  closeDetailsLabel,
  allocationsLabel,
  labels,
}: {
  context: PlannerCellContext;
  onAction?: (key: Key) => void;
  actionLabel: string;
  closeDetailsLabel: string;
  allocationsLabel: string;
  labels: PlannerGridLabels;
}) {
  const { cellKey, row, week, cell, capacityMinutes, close } = context;
  const derived = derivePlannerCell({
    committedMinutes: cell?.committedMinutes ?? 0,
    tentativeMinutes: cell?.tentativeMinutes ?? 0,
    capacityMinutes,
    isAcknowledged: cell?.isAcknowledged,
  });
  const isClosed = Boolean(week.isClosed);
  const isUnfilled = row.kind === "unfilled";
  const status = isUnfilled
    ? ({ tone: "neutral", label: labels.statusUnfilled } as const)
    : resolvePopoverStatus({
        isClosed,
        band: derived.band,
        isAcknowledged: derived.isAcknowledged,
        tentativeMinutes: derived.tentativeMinutes,
        committedMinutes: derived.committedMinutes,
        labels,
      });

  return (
    <div className="vps-planner__popover-body">
      <div className="vps-planner__popover-header">
        <div className="vps-planner__popover-title-group">
          <div className="vps-planner__popover-title">{row.name}</div>
          <div className="vps-planner__popover-meta">
            {week.label}
            {week.rangeLabel ? ` · ${week.rangeLabel}` : ""}
            {isUnfilled
              ? null
              : ` · ${labels.capacityLabel} ${formatPlannerHours(derived.capacityMinutes)}`}
          </div>
        </div>
        <IconButton
          icon={X}
          label={closeDetailsLabel}
          variant="ghost"
          size="sm"
          onPress={close}
        />
      </div>

      <div className="vps-planner__popover-summary">
        <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
        <div className="vps-planner__popover-metrics">
          {isUnfilled ? (
            <span>
              {labels.neededLabel}:{" "}
              <strong>
                {formatPlannerHours(derived.committedMinutes + derived.tentativeMinutes)}
              </strong>
            </span>
          ) : (
            <>
              <span>
                {labels.committedLabel}:{" "}
                <strong>{formatPlannerHours(derived.committedMinutes)}</strong> (
                {derived.committedPercent}%)
              </span>
              {derived.tentativeMinutes > 0 ? (
                <span>
                  {labels.tentativeLabel}:{" "}
                  <strong>+{formatPlannerHours(derived.tentativeMinutes)}</strong> (+
                  {derived.tentativePercent}%)
                </span>
              ) : null}
              {derived.excessMinutes > 0 ? (
                <span>
                  {labels.overCapacityLabel}:{" "}
                  <strong>+{formatPlannerHours(derived.excessMinutes)}</strong>
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>

      {cell?.allocations && cell.allocations.length > 0 ? (
        <ul className="vps-planner__popover-list" aria-label={allocationsLabel}>
          {cell.allocations.map((alloc) => (
            <li key={alloc.id} className="vps-planner__popover-item">
              <span className="vps-planner__popover-project">
                {alloc.projectKey ? (
                  <LabelChip color={alloc.color}>{alloc.projectKey}</LabelChip>
                ) : null}
                <span>{alloc.project}</span>
              </span>
              <span className="vps-planner__popover-hours">
                {formatPlannerHours(alloc.minutes)}
                {alloc.isTentative ? ` ${labels.tentativeSuffix}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <DayMarkList label={labels.overDaysLabel} marks={cell?.overDays} />
      <DayMarkList label={labels.closedDaysLabel} marks={cell?.closedDays} />

      {cell?.note || week.note ? (
        <p className="vps-planner__popover-note">{cell?.note ?? week.note}</p>
      ) : null}

      {onAction && !isClosed ? (
        <div className="vps-planner__popover-actions">
          <Button
            variant="secondary"
            size="sm"
            onPress={() => {
              onAction(cellKey);
              close();
            }}
          >
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
