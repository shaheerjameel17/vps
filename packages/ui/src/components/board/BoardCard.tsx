// Board card component (ADR-013, PLT-36, PLT-111, A-35).
import { useContext, useId, useLayoutEffect } from "react";
import { Button as AriaButton, GridListItem } from "react-aria-components";
import { PriorityIcon, TaskStatusIcon } from "../../glyphs";
import { Ban, Calendar, Icon, SquareCheck, Timer } from "../../icons";
import { Avatar } from "../Avatar";
import { noDateText, parseBusinessDate } from "../businessDate";
import { DateChip, formatChipDate } from "../DateChip";
import { formatDuration } from "../duration";
import { LabelChip } from "../LabelChip";
import { usePlatform, useToday, useVultoLocale } from "../VultoProvider";
import { boardCardDescription, isClosedStatus, isSet, moveHint } from "./boardText";
import { ColumnContext, type BoardCardProps } from "./types";

/** A task on a board. It can be moved when the board has `onMove`. */
export function BoardCard(props: BoardCardProps) {
  const {
    id,
    taskKey,
    title,
    status,
    assignee,
    priority,
    dueDate,
    subtasks,
    estimateMinutes,
    labels,
    blockedReason,
    createdOn,
    isCurrent,
    isDisabled,
    onAction,
  } = props;
  const today = useToday();
  const locale = useVultoLocale();
  const column = useContext(ColumnContext);
  const platform = usePlatform();
  const isTabStop = column?.isTabStop ?? true;
  const isMovable = column?.isMovable ?? false;
  const descriptionId = useId();
  const registration = useId();
  const addCard = column?.addCard;
  useLayoutEffect(
    () => addCard?.(registration, !isDisabled),
    [addCard, registration, isDisabled],
  );
  const hasChips = Boolean(
    blockedReason ||
    priority ||
    isSet(dueDate) ||
    subtasks ||
    estimateMinutes !== undefined ||
    labels?.length,
  );
  return (
    <GridListItem
      id={id}
      className="vps-board-card"
      textValue={`${taskKey} ${title}`}
      isDisabled={isDisabled}
      onAction={onAction}
      data-current={isCurrent ? "" : undefined}
      // GridListItem does not pass aria-current on, so it is set on the row element itself.
      ref={(row) => {
        if (!row) return;
        if (isCurrent) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      }}
      // The description is set here, not with React Aria's `description` slot, which would
      // add it to the row's name: the name is the key and title only.
      render={(domProps) => (
        <div
          {...domProps}
          aria-describedby={descriptionId}
          tabIndex={isTabStop ? domProps.tabIndex : -1}
        />
      )}
    >
      <div className="vps-board-card__content">
        <div className="vps-board-card__top">
          <span className="vps-board-card__key">{taskKey}</span>
          {assignee ? <Avatar name={assignee.name} src={assignee.avatarSrc} /> : null}
        </div>
        <div className="vps-board-card__heading">
          <span className="vps-board-card__status">
            <TaskStatusIcon status={status} size="sm" />
          </span>
          <span className="vps-board-card__title" title={title}>
            {title}
          </span>
        </div>
        {hasChips ? (
          <div className="vps-board-card__chips">
            {blockedReason ? (
              <span className="vps-board-chip" data-tone="blocked">
                <Icon icon={Ban} size="sm" color="inherit" />
                <span className="vps-board-chip__text">Blocked: {blockedReason}</span>
              </span>
            ) : null}
            {priority ? (
              <span className="vps-board-chip" data-icon-only="">
                <PriorityIcon priority={priority} size="sm" />
              </span>
            ) : null}
            {isSet(dueDate) ? (
              isClosedStatus(status) ? (
                <span className="vps-board-chip">
                  <Icon icon={Calendar} size="sm" color="inherit" />
                  {parseBusinessDate(dueDate) === null ? (
                    noDateText
                  ) : (
                    <time dateTime={dueDate}>
                      {formatChipDate(dueDate, today, locale)}
                    </time>
                  )}
                </span>
              ) : (
                <DateChip date={dueDate} />
              )
            ) : null}
            {subtasks ? (
              <span className="vps-board-chip">
                <Icon icon={SquareCheck} size="sm" color="inherit" />
                {subtasks.done}/{subtasks.total}
              </span>
            ) : null}
            {estimateMinutes !== undefined ? (
              <span className="vps-board-chip">
                <Icon icon={Timer} size="sm" color="inherit" />
                {formatDuration(estimateMinutes)}
              </span>
            ) : null}
            {labels?.map((label) => (
              <LabelChip key={label.name} color={label.color}>
                {label.name}
              </LabelChip>
            ))}
          </div>
        ) : null}
        {isSet(createdOn) ? (
          <div className="vps-board-card__created">
            {parseBusinessDate(createdOn) === null ? (
              noDateText
            ) : (
              <>
                Created{" "}
                <time dateTime={createdOn}>
                  {formatChipDate(createdOn, today, locale)}
                </time>
              </>
            )}
          </div>
        ) : null}
        <span id={descriptionId} className="vps-board-card__description">
          {boardCardDescription(props, { today, locale })}
          {isMovable && !isDisabled ? `. ${moveHint(platform)}` : null}
        </span>
        {/* For a screen reader without a keyboard: it moves the card, and React Aria names it. */}
        {isMovable ? (
          <AriaButton
            slot="drag"
            className="vps-board-card__description"
            excludeFromTabOrder
          />
        ) : null}
      </div>
    </GridListItem>
  );
}
