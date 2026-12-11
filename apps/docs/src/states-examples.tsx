// The examples the three state pages and their stories share (PLT-83): a list, a table and a
// panel of fictional tasks and people, and a retry that the caller settles.
import {
  CalendarRange,
  EmptyState,
  ErrorState,
  Inbox,
  List,
  ListRow,
  ListTodo,
  LoadingState,
  NoPermissionState,
  PanelSection,
  PanelStack,
  size,
  space,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  MessageSquare,
} from "@vps/ui";
import { type CSSProperties, type PropsWithChildren, useRef, useState } from "react";
import { hairline } from "./foundation-page";

export const stack: CSSProperties = {
  display: "grid",
  gap: space["16"],
  inlineSize: "100%",
};

const frame: CSSProperties = {
  inlineSize: "100%",
  maxInlineSize: size.overlay["dialog-lg"],
  border: hairline,
};

export function Frame({ children }: PropsWithChildren) {
  return <div style={frame}>{children}</div>;
}

export const tasks = ["Reconcile Q3 timesheets", "Draft the change order"];

export function TaskList() {
  return (
    <List aria-label="Tasks">
      {tasks.map((task) => (
        <ListRow key={task} id={task} title={task} />
      ))}
    </List>
  );
}

export function EmptyList({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <List
      aria-label="Tasks"
      renderEmptyState={() => (
        <EmptyState
          size="inline"
          icon={ListTodo}
          title="No tasks yet"
          description="Tasks you are given show here."
          action={{ label: "New task", onAction }}
        />
      )}
    >
      {[]}
    </List>
  );
}

export function EmptyPeople({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <Table
      aria-label="People"
      renderEmptyState={() => (
        <EmptyState
          size="inline"
          icon={CalendarRange}
          title="Nobody is booked"
          description="Bookings for this week show here."
          action={{ label: "Book people", onAction }}
        />
      )}
    >
      <TableHeader>
        <TableColumn id="name" isRowHeader defaultWidth="1fr">
          Person
        </TableColumn>
        <TableColumn id="utilisation" align="end" defaultWidth="1fr">
          Utilisation
        </TableColumn>
      </TableHeader>
      <TableBody items={[]}>
        {() => (
          <TableRow id="none" textValue="none">
            <TableCell />
            <TableCell />
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function Panel({ children }: PropsWithChildren) {
  return (
    <div style={{ inlineSize: size.panel.properties, maxInlineSize: "100%" }}>
      <PanelStack>
        <PanelSection title="Activity" headingLevel={3}>
          {children}
        </PanelSection>
      </PanelStack>
    </div>
  );
}

export function EmptyPanel() {
  return (
    <Panel>
      <EmptyState
        size="inline"
        icon={MessageSquare}
        title="No comments"
        description="Comments on this task show here."
        link={{ label: "About comments", href: "#comments" }}
      />
    </Panel>
  );
}

export function LoadingPanel() {
  return (
    <Panel>
      <LoadingState label="comments" shape="spinner" />
    </Panel>
  );
}

export function ErrorPanel() {
  return (
    <Panel>
      <ErrorState
        size="inline"
        title="Comments did not load"
        description="Check your connection and try again."
        onRetry={() => {}}
      />
    </Panel>
  );
}

export function EmptyPage({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <EmptyState
      icon={Inbox}
      title="Your inbox is clear"
      description="Mentions, approvals and assignments arrive here."
      action={{ label: "Open my work", onAction }}
      link={{ label: "About the inbox", href: "#inbox" }}
      headingLevel={3}
    />
  );
}

/** Ends a retry: `true` loads the tasks, `false` fails again. */
export type Finish = (loaded: boolean) => void;

/** On the usage pages a retry takes a moment, and the second one works. */
function useSlowSettle() {
  const attempts = useRef(0);
  return (finish: Finish) => {
    attempts.current += 1;
    setTimeout(() => finish(attempts.current > 1), 1000);
  };
}

/** The tasks list, failing. The error stays while it retries, so focus can stay on Retry. */
export function RetryingList({ settle }: { settle?: (finish: Finish) => void }) {
  const slow = useSlowSettle();
  const [state, setState] = useState<"error" | "retrying" | "ready">("error");
  const content = useRef<HTMLDivElement>(null);
  if (state === "ready") {
    return (
      <div ref={content} role="group" aria-label="Loaded tasks">
        <TaskList />
      </div>
    );
  }
  return (
    <ErrorState
      size="inline"
      title="Tasks did not load"
      description="Check your connection and try again."
      details="GET /tasks: 503 Service Unavailable"
      isPending={state === "retrying"}
      focusAfterRetryRef={content}
      onRetry={() => {
        setState("retrying");
        (settle ?? slow)((loaded) => setState(loaded ? "ready" : "error"));
      }}
    />
  );
}

export function ErrorPeople() {
  return (
    <ErrorState
      size="inline"
      title="Bookings did not load"
      description="Check your connection and try again."
      onRetry={() => {}}
    />
  );
}

export function NoPermissionPage({
  onAction,
  includeLink = true,
}: {
  onAction?: () => void;
  includeLink?: boolean;
}) {
  return (
    <NoPermissionState
      title="You don't have access to this project"
      description="Ask a workspace admin or the project owner to grant you access."
      action={onAction ? { label: "Request access", onAction } : undefined}
      link={includeLink ? { label: "About project roles", href: "#roles" } : undefined}
      headingLevel={3}
    />
  );
}

export function NoPermissionList({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <List
      aria-label="Tasks"
      renderEmptyState={() => (
        <NoPermissionState
          size="inline"
          title="Tasks are restricted"
          description="Ask a project manager to add you to this project."
          action={{ label: "Request access", onAction }}
        />
      )}
    >
      {[]}
    </List>
  );
}

export function NoPermissionPeople({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <Table
      aria-label="People"
      renderEmptyState={() => (
        <NoPermissionState
          size="inline"
          title="Capacity is restricted"
          description="Ask a resource manager to grant access to team bookings."
          action={{ label: "Request access", onAction }}
        />
      )}
    >
      <TableHeader>
        <TableColumn id="name" isRowHeader defaultWidth="1fr">
          Person
        </TableColumn>
        <TableColumn id="utilisation" align="end" defaultWidth="1fr">
          Utilisation
        </TableColumn>
      </TableHeader>
      <TableBody items={[]}>
        {() => (
          <TableRow id="none" textValue="none">
            <TableCell />
            <TableCell />
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function NoPermissionPanel({ onAction = () => {} }: { onAction?: () => void }) {
  return (
    <Panel>
      <NoPermissionState
        size="inline"
        title="Activity is restricted"
        description="Ask a workspace admin for viewer access."
        action={{ label: "Request access", onAction }}
        link={{ label: "Role permissions", href: "#roles" }}
      />
    </Panel>
  );
}
