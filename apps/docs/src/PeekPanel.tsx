// Components / Peek panel (PLT-76). The usage page and the "Task peek" the stories share: a
// list of tasks on the left and the peek of the current one on the right.
import {
  color,
  Copy,
  Ellipsis,
  ExternalLink,
  IconButton,
  Link as LinkIcon,
  List,
  ListRow,
  MenuItem,
  MenuTrigger,
  PeekPanel,
  radius,
  size,
  space,
  TaskStatusIcon,
  taskStatusLabels,
  Trash2,
  type,
  type PeekBreadcrumbItem,
  type TaskStatus,
} from "@vps/ui";
import { type PropsWithChildren, useRef, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { hairline, textStyle } from "./foundation-page";

export interface PeekTask {
  id: string;
  title: string;
  status: TaskStatus;
  description: string;
}

export const peekTasks: PeekTask[] = [
  {
    id: "t1",
    title: "Reconcile Q3 timesheets",
    status: "in_progress",
    description:
      "Match the signed timesheets against the statement of work before the invoice goes out.",
  },
  {
    id: "t2",
    title: "Draft the scope change",
    status: "todo",
    description: "Write the change order for the two extra workshops.",
  },
  {
    id: "t3",
    title: "Review the bench forecast",
    status: "in_review",
    description: "Check the four-week view against confirmed demand.",
  },
  {
    id: "t4",
    title: "Send the client summary",
    status: "backlog",
    description: "One page with progress, risks and next steps.",
  },
];

export function crumbsFor(title: string): PeekBreadcrumbItem[] {
  return [{ label: "Harbour audit", href: "#harbour" }, { label: title }];
}

/** Open full page and a "…" menu: the actions a peek header carries (§16 item 4). */
export function PeekActions({ onAction }: { onAction?: (id: string) => void }) {
  return (
    <>
      <IconButton
        icon={ExternalLink}
        label="Open full page"
        variant="ghost"
        size="sm"
        onPress={() => onAction?.("open")}
      />
      <MenuTrigger
        aria-label="More actions"
        placement="bottom end"
        onAction={(key) => onAction?.(key)}
        trigger={
          <IconButton icon={Ellipsis} label="More actions" variant="ghost" size="sm" />
        }
      >
        <MenuItem id="link" icon={LinkIcon}>
          Copy link
        </MenuItem>
        <MenuItem id="duplicate" icon={Copy}>
          Duplicate
        </MenuItem>
        <MenuItem id="delete" icon={Trash2} isDanger>
          Delete
        </MenuItem>
      </MenuTrigger>
    </>
  );
}

/** The content area the panel docks in. It is positioned, so the card sits at its end. */
export function Area({ height, children }: PropsWithChildren<{ height: string }>) {
  return (
    <div
      style={{
        position: "relative",
        boxSizing: "border-box",
        inlineSize: "100%",
        blockSize: height,
        overflow: "hidden",
        background: color.bg.surface,
        color: color.text.primary,
        border: hairline,
        borderRadius: radius.panel,
      }}
    >
      {children}
    </div>
  );
}

export function TaskPeek({
  onAction,
  height = "100vh",
}: {
  onAction?: (id: string) => void;
  height?: string;
}) {
  const [index, setIndex] = useState(0);
  const [isOpen, setOpen] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);
  const task = peekTasks[index] as PeekTask;
  return (
    <Area height={height}>
      {/* The list keeps clear of the panel while there is room for both. */}
      <div
        ref={listRef}
        style={{
          boxSizing: "border-box",
          inlineSize: `max(${size.column.label}, 100% - ${size.panel.peek} - ${space[16]})`,
          maxInlineSize: "100%",
          paddingBlock: space[8],
        }}
      >
        <List aria-label="Tasks">
          {peekTasks.map((row, position) => (
            <ListRow
              key={row.id}
              id={row.id}
              title={row.title}
              textValue={`${row.title}, ${taskStatusLabels[row.status]}`}
              leading={<TaskStatusIcon status={row.status} decorative />}
              isCurrent={isOpen && position === index}
              onAction={() => {
                setIndex(position);
                setOpen(true);
              }}
            />
          ))}
        </List>
      </div>
      <PeekPanel
        breadcrumb={crumbsFor(task.title)}
        isOpen={isOpen}
        onOpenChange={setOpen}
        onPrevious={() => setIndex(index - 1)}
        onNext={() => setIndex(index + 1)}
        isPreviousDisabled={index === 0}
        isNextDisabled={index === peekTasks.length - 1}
        returnFocus={() =>
          listRef.current?.querySelector<HTMLElement>(`[data-key="${task.id}"]`)
        }
        actions={<PeekActions onAction={onAction} />}
      >
        <p style={{ marginBlockStart: 0 }}>{task.description}</p>
        <p style={{ ...textStyle(type.meta), color: color.text.muted }}>
          {taskStatusLabels[task.status]}
        </p>
      </PeekPanel>
    </Area>
  );
}

const longList = Array.from({ length: 60 }, (_, position) => ({
  id: `long-${position + 1}`,
  title: `${(peekTasks[position % peekTasks.length] as PeekTask).title}, part ${position + 1}`,
}));

/** A list longer than the window, with the peek docked to the window (PLT-153). */
export function PeekOverLongList() {
  const [open, setOpen] = useState<string | undefined>("long-1");
  const shown = longList.find((row) => row.id === open);
  return (
    <div style={{ background: color.bg.surface, color: color.text.primary }}>
      <List aria-label="All tasks">
        {longList.map((row) => (
          <ListRow
            key={row.id}
            id={row.id}
            title={row.title}
            textValue={row.title}
            isCurrent={row.id === open}
            onAction={() => setOpen(row.id)}
          />
        ))}
      </List>
      <PeekPanel
        position="viewport"
        breadcrumb={crumbsFor(shown?.title ?? "")}
        isOpen={shown !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpen(undefined);
        }}
      >
        {longList.map((row) => (
          <p key={row.id}>{row.title}</p>
        ))}
      </PeekPanel>
    </div>
  );
}

function StaticPeek({
  title,
  breadcrumbLabel,
  stepping,
}: {
  title: string;
  breadcrumbLabel: string;
  stepping: boolean;
}) {
  return (
    <Area height={size.panel.properties}>
      <PeekPanel
        defaultOpen
        breadcrumb={crumbsFor(title)}
        breadcrumbLabel={breadcrumbLabel}
        onPrevious={stepping ? () => {} : undefined}
        onNext={stepping ? () => {} : undefined}
        isPreviousDisabled
      >
        <p style={{ marginBlockStart: 0 }}>
          {stepping
            ? "At the first item: previous is disabled."
            : "Without stepping: only the actions and close."}
        </p>
      </PeekPanel>
    </Area>
  );
}

export function PeekPanelPage() {
  return (
    <UsagePage
      title="Peek panel"
      summary="An object opened from a list, in a floating card at the end of the content. It is not modal: the list stays usable, J and K step through it and Escape closes the card."
      links="Linear ENG-006 §5, §7, §8, §13.4, §14.2, §15.2, §16 item 4 · PRD-008 §4, §5 · ADR-013 · PLT-76 · PLT-153"
      purposeNote="Open an object from a list in the peek first; Enter or Open full page goes to the page. Open the Task peek story to try it."
      purpose={<TaskPeek height={size.panel.peek} />}
      anatomy={[
        [
          "Card",
          "bg.overlay with a border.default hairline, radius panel and elevation 1, docked to the inline end. No scrim and no focus trap.",
        ],
        ["Breadcrumb", "Links to the ancestors and the item shown, which is current."],
        [
          "Previous and next",
          "Icon buttons with K and J in their tooltips; disabled at the ends.",
        ],
        ["Actions", "Your icon buttons and a … menu, then Close with Esc."],
        ["Body", "Scrolls on its own, in the reading type."],
      ]}
      variantsNote="With or without previous and next. Docked to the content area, which must be positioned and have a height, or with position viewport to the window: then it keeps the window's height and its place while a long page scrolls. See the Over a long list story."
      variants={
        <SpecimenRow label="header">
          <StaticPeek
            title="Draft the scope change"
            breadcrumbLabel="Breadcrumb, first item"
            stepping
          />
          <StaticPeek
            title="Send the client summary"
            breadcrumbLabel="Breadcrumb, no stepping"
            stepping={false}
          />
        </SpecimenRow>
      }
      statesNote="The controls are buttons and links with the states of those components. The previous button shows the disabled state at the first item."
      states={
        <StaticPeek
          title="Review the bench forecast"
          breadcrumbLabel="Breadcrumb, states"
          stepping
        />
      }
      keyboard={[
        ["Enter on a row", "Opens the peek and moves focus into it."],
        [
          "Tab",
          "Moves through the header, then the body. It can leave the panel for the list.",
        ],
        ["J", "Shows the next item."],
        ["K", "Shows the previous item."],
        ["Escape", "Closes the panel and returns focus to the element that opened it."],
      ]}
      accessibility={[
        "A non-modal dialog (aria-modal is false) named by the item shown, because it takes focus, closes with Escape and gives focus back. It is not a landmark: it is a temporary view over the page.",
        "The breadcrumb is a nav of links; the last one has aria-current=page.",
        "J, K and Escape are ignored while a modal, a menu or a text field has them.",
        "The body is a tab stop, so it can be scrolled from the keyboard.",
        "Text holds 4.5:1 and icons and focus rings 3:1 on the card in both themes.",
      ]}
      doItems={[
        "Keep the list usable beside it.",
        "Disable previous and next at the ends.",
        "Use position viewport when the list is as long as its rows, so the page is what scrolls.",
        "Pass returnFocus when J and K move to another row.",
      ]}
      dontItems={[
        "Add a scrim or trap focus; use a dialog for that.",
        "Use it for a form that must be finished.",
      ]}
      stylesheets={[stylesheetOf("PeekPanel")]}
    />
  );
}
