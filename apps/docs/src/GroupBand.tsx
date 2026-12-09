// Components / Group band (PLT-69). The usage page, the state matrix and the scrolling list
// the stories share.
import { GroupBand, List, size, TaskStatusIcon, type TaskStatus } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage, type MatrixState } from "./component-page";
import {
  ListFrame,
  ListRowPage,
  taskGroups,
  TaskRow,
  tasks,
  VpsTaskList,
} from "./ListRow";

export { ListRowPage };

/** Rows from the task list, so a group has something to hold. */
const rowsOf = (status: TaskStatus) => tasks.filter((task) => task.status === status);

/**
 * Many rows under three bands, in a frame with a height, so the list scrolls and a sticky
 * band has something to stick to.
 */
export function ScrollingTaskList({ isSticky = true }: { isSticky?: boolean }) {
  const groups = [
    { label: "In progress", status: "in_progress", copies: 3 },
    { label: "Todo", status: "todo", copies: 3 },
  ] as const;
  return (
    <ListFrame height={size.overlay["dialog-sm"]}>
      <List aria-label="Scrolling tasks" selectionMode="none">
        {groups.map((group) => (
          <GroupBand
            key={group.status}
            label={group.label}
            count={rowsOf(group.status).length * group.copies}
            isSticky={isSticky}
            glyph={<TaskStatusIcon status={group.status} decorative />}
          >
            {Array.from({ length: group.copies }, (_, copy) =>
              rowsOf(group.status).map((task) => (
                <TaskRow
                  key={`${task.id}-${copy}`}
                  task={{ ...task, id: `${task.id}-${copy}` }}
                />
              )),
            )}
          </GroupBand>
        ))}
      </List>
    </ListFrame>
  );
}

const bandRows = ["open", "closed", "open with glyph", "closed with glyph"] as const;
const bandStates = ["default", "hover", "pressed", "focus-visible"] as const;

function bandCell(row: string, state: MatrixState) {
  const group = taskGroups[0];
  return (
    <ListFrame>
      <List aria-label={`States: ${row}, ${state}`} selectionMode="none">
        <GroupBand
          label={group.label}
          count={4}
          defaultExpanded={row.startsWith("open")}
          glyph={
            row.endsWith("glyph") ? (
              <TaskStatusIcon status="in_progress" decorative />
            ) : undefined
          }
        >
          <TaskRow task={tasks[0] as (typeof tasks)[number]} />
        </GroupBand>
      </List>
    </ListFrame>
  );
}

export function GroupBandStateMatrix() {
  return (
    <StateMatrix
      label="Group band states"
      rows={bandRows}
      rowHeading="Band"
      states={bandStates}
      target="button"
      render={bandCell}
    />
  );
}

export function GroupBandPage() {
  return (
    <UsagePage
      title="Group band"
      summary="A rounded band that heads a group of rows: a status glyph, a label and a count, and a chevron that collapses the group. It can stick to the top of a list that scrolls."
      links="Linear ENG-006 §5, §6, §8, §13.4, §14.2, §15.3 · ADR-013 · PLT-69"
      purposeNote="Use a group band to split a long list by status, project or person. The band itself separates groups, so there is no gap between them. The VPS task list story shows two bands over eight rows."
      purpose={
        <ListFrame>
          <VpsTaskList />
        </ListFrame>
      }
      anatomy={[
        [
          "Band",
          "A button in a heading: bg.subtle at radius.control, size.row.group tall (36 Comfortable, 32 Compact), inset space.8 from the list's edges.",
        ],
        [
          "Chevron",
          "Down when open, right when closed. It turns within motion.fast; with reduced motion it is swapped, not turned (as in the sidebar).",
        ],
        [
          "Glyph",
          "An optional status glyph or icon before the label. Decoration: the label names the group.",
        ],
        ["Label", "Body-strong, one line, cut with an ellipsis if it is too long."],
        [
          "Count",
          "Muted, after the label. It counts the group's rows, shown or not, so a closed group still says how many it holds.",
        ],
        [
          "Rows",
          "The group's ListRows. They are in the list's one grid, so the arrow keys cross groups.",
        ],
        [
          "Sticky",
          "Optional. The band stays at the top of the scrolling list while its rows are in view, on a header that is the colour of the list so the rows pass behind it.",
        ],
      ]}
      variantsNote="Open and closed, with and without a glyph, and sticky in a list that scrolls. A band can be uncontrolled, starting open or closed, or controlled by the page."
      variants={
        <>
          <SpecimenRow label="open and closed">
            <ListFrame>
              <List aria-label="Open and closed" selectionMode="none">
                <GroupBand
                  label="In progress"
                  count={1}
                  glyph={<TaskStatusIcon status="in_progress" decorative />}
                >
                  <TaskRow task={tasks[0] as (typeof tasks)[number]} />
                </GroupBand>
                <GroupBand
                  label="Todo"
                  count={4}
                  defaultExpanded={false}
                  glyph={<TaskStatusIcon status="todo" decorative />}
                />
                <GroupBand label="Without a glyph" count={0} defaultExpanded={false} />
              </List>
            </ListFrame>
          </SpecimenRow>
          <SpecimenRow label="sticky, scrolling">
            <ScrollingTaskList />
          </SpecimenRow>
        </>
      }
      statesNote="Open and closed, with and without a glyph, in default, hover, pressed and focus-visible. Hover, pressed and focus-visible are held here for the picture. Hover and pressed use bg.pressed, because bg.hover is the same colour as the band in Light."
      states={<GroupBandStateMatrix />}
      keyboard={[
        [
          "Tab",
          "Moves focus to a band's button. The rows of the list are one tab stop of their own.",
        ],
        ["Enter or Space", "Collapses or expands the group. aria-expanded follows."],
        [
          "Arrow Down and Arrow Up",
          "From a row: move to the next row, across the band, and skip the rows of a closed group.",
        ],
      ]}
      accessibility={[
        "The band is a button inside a heading, so a screen reader can list the groups by heading and open each one. The heading level is 3 unless set, because a list sits below the page's h1 and h2.",
        "The button has aria-expanded and aria-controls pointing at the group of rows. Its name is the label and the count, such as In progress 4.",
        "A closed group removes its rows from the grid, so they are not read and not reachable.",
        "The label holds 4.5:1 on the band and the chevron 3:1, in both themes, on every surface the list can sit on.",
        "The band is 36 px tall (32 Compact) and 44 px on touch screens. Focus is a ring drawn inside the band.",
        "The chevron is a shape as well as a position: the open and closed bands differ by more than colour.",
      ]}
      doItems={[
        "Name the group in the label and give the count of its rows.",
        "Keep the glyph decorative; the label carries the meaning.",
        "Set isSticky when a list is long enough to scroll.",
        "Control the band when the page remembers which groups are closed.",
      ]}
      dontItems={[
        "Put a gap between groups; the band separates them.",
        "Use the band for a heading that is not a group of rows.",
        "Nest a band inside a band; one level of grouping.",
        "Put an action button inside the band; the whole band is the toggle.",
      ]}
      stylesheets={[stylesheetOf("GroupBand")]}
    />
  );
}
