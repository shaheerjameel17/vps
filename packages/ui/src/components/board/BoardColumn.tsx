// Board column component (ADR-013, PLT-36, PLT-111, A-35).
import {
  Children,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Button as AriaButton, GridList } from "react-aria-components";
import { TaskStatusIcon, taskStatusLabels } from "../../glyphs";
import { Ellipsis, Icon, Plus } from "../../icons";
import { IconButton } from "../Button";
import { MenuTrigger } from "../Menu";
import { keyOf } from "../selection";
import { useColumnMove } from "./boardMove";
import { useRegistry } from "./boardRegistry";
import { boardColumnName } from "./boardText";
import { BoardContext, ColumnContext, type BoardColumnProps } from "./types";

const noopSubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Status column inside a `Board` rendering a header, count, and cards. */
export function BoardColumn<T extends object>({
  status,
  name = taskStatusLabels[status],
  id,
  onAdd,
  menu,
  onMenuAction,
  items,
  dependencies,
  children,
}: BoardColumnProps<T>) {
  const board = useContext(BoardContext);
  const columnId = id ?? status;
  const instance = useId();
  const root = useRef<HTMLDivElement>(null);
  const data = useMemo(() => items && [...items], [items]);
  // Whether each registered card can take focus.
  const [cards, addCard] = useRegistry<boolean>();
  const isMounted = useIsMounted();

  // What the column was given. It decides whether there is a grid at all.
  const given = data ? data.length : Children.toArray(children as ReactNode).length;
  // What it holds. Nothing has registered on a server or in the first render.
  const count = isMounted ? cards.size : given;
  const hasFocusable = [...cards.values()].some(Boolean);
  const addColumn = board?.addColumn;
  useLayoutEffect(() => {
    if (!hasFocusable || !root.current) return;
    return addColumn?.(instance, root.current);
  }, [addColumn, instance, hasFocusable]);

  const move = board?.move;
  const dragAndDropHooks = useColumnMove({ move, column: columnId, name, root });
  const onCardsChange = board?.onCardsChange;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the cards change
  useLayoutEffect(() => onCardsChange?.(), [cards]);

  const isTabStop = board === undefined || board.activeColumn === instance;
  const isMovable = move !== undefined;
  const column = useMemo(
    () => ({ isTabStop, isMovable, addCard }),
    [isTabStop, isMovable, addCard],
  );
  return (
    <div
      ref={root}
      className="vps-board-column"
      role="group"
      aria-label={boardColumnName(name, count)}
      data-board-column={columnId}
    >
      <div className="vps-board-column__header">
        <TaskStatusIcon status={status} size="md" decorative />
        <span className="vps-board-column__name" title={name}>
          {name}
        </span>
        {/* The group's name already says the count. */}
        <span className="vps-board-column__count" aria-hidden="true">
          {count}
        </span>
        <span className="vps-board-column__actions">
          {menu ? (
            <MenuTrigger
              aria-label={`${name} column options`}
              placement="bottom end"
              onAction={onMenuAction}
              trigger={
                <IconButton
                  icon={Ellipsis}
                  label={`${name} column options`}
                  variant="ghost"
                  size="sm"
                />
              }
            >
              {menu}
            </MenuTrigger>
          ) : null}
          {onAdd ? (
            <IconButton
              icon={Plus}
              label={`Add task to ${name}`}
              variant="ghost"
              size="sm"
              onPress={onAdd}
            />
          ) : null}
        </span>
      </div>
      <div className="vps-board-column__body">
        {/* A column without cards takes one as well, so it has its grid. */}
        {given > 0 || move ? (
          <ColumnContext value={column}>
            <GridList
              aria-label={`${name} tasks`}
              className="vps-board-column__cards"
              items={data}
              dependencies={dependencies}
              selectionMode="none"
              keyboardNavigationBehavior="arrow"
              // Letters are the row keys' and the app's shortcuts (§23.2).
              disallowTypeAhead
              dragAndDropHooks={dragAndDropHooks}
              onAction={board?.onAction && ((key) => board.onAction?.(keyOf(key)))}
              render={(props) => (
                <div
                  {...props}
                  hidden={count === 0 && !move?.isDragging}
                  tabIndex={isTabStop ? props.tabIndex : -1}
                />
              )}
            >
              {children}
            </GridList>
          </ColumnContext>
        ) : null}
        {count === 0 && onAdd && !move?.isDragging ? (
          <AriaButton
            className="vps-board-column__ghost"
            aria-label={`Add the first task to ${name}`}
            onPress={onAdd}
          >
            <Icon icon={Plus} size="md" color="inherit" />
          </AriaButton>
        ) : null}
      </div>
    </div>
  );
}
