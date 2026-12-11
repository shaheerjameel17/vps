// Fictional Vulto Studio fixtures and pure state-transition helpers for Patterns / Four states
// (Linear ENG-006 §6, §7, §8, §19.4, §19.5, §19.7; PLT-83, PLT-96).
import type {
  BusinessDate,
  CalloutRaisedBy,
  LabelChipColor,
  Priority,
  StatusLabelTone,
  TaskStatus,
} from "@vps/ui";
import { day } from "./day";

export const surfaceKinds = ["list", "board", "panel"] as const;
export type SurfaceKind = (typeof surfaceKinds)[number];

export const viewStates = [
  "populated",
  "loading",
  "empty",
  "error",
  "no_permission",
] as const;
export type ViewState = (typeof viewStates)[number];

export type RetryOutcome = "succeed" | "fail";

export const viewStateLabels: Readonly<Record<ViewState, string>> = {
  populated: "Populated",
  loading: "Loading",
  empty: "Empty",
  error: "Error",
  no_permission: "No permission",
};

export const surfaceLabels: Readonly<Record<SurfaceKind, string>> = {
  list: "List",
  board: "Board",
  panel: "Panel",
};

/** What the polite announcer says after "Loading " for each surface (ENG-006 §19.5). */
export function surfaceLoadingLabel(surface: SurfaceKind): string {
  switch (surface) {
    case "list":
      return "tasks";
    case "board":
      return "board tasks";
    case "panel":
      return "project properties";
  }
}

/** Accessible name of the populated content wrapper that receives focus after recovery. */
export function surfaceRegionLabel(surface: SurfaceKind): string {
  switch (surface) {
    case "list":
      return "Loaded Vulto Studio tasks";
    case "board":
      return "Loaded Vulto Studio board";
    case "panel":
      return "Loaded Vulto Studio properties";
  }
}

/** Whether an empty surface should render a create action (ENG-006 §7: hidden, not disabled). */
export function shouldShowEmptyAction(canCreate: boolean): boolean {
  return canCreate;
}

/** Next state after activating an empty state's primary action. */
export function nextStateAfterCreate(canCreate: boolean): ViewState {
  return canCreate ? "populated" : "empty";
}

/** Next state after a retry settles. */
export function nextStateAfterRetry(outcome: RetryOutcome): ViewState {
  return outcome === "succeed" ? "populated" : "error";
}

/**
 * Live-region rule (ENG-006 §19.5): role="alert" only when the error answers the user's own
 * action (or a failed retry, which ErrorState handles internally). Page-load errors have no
 * live role.
 */
export function errorRaisedBy(triggeredByUser: boolean): CalloutRaisedBy {
  return triggeredByUser ? "action" : "page";
}

export interface StudioTaskFixture {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  assignee: string;
  due?: BusinessDate;
  createdOn: BusinessDate;
  estimateMinutes?: number;
  subtasks?: { done: number; total: number };
  label?: { name: string; color: LabelChipColor };
}

export const studioListTasks: readonly StudioTaskFixture[] = [
  {
    id: "vst-101",
    key: "VST-101",
    title: "Confirm W4 holiday capacity for Northwind Portal",
    status: "in_progress",
    priority: "high",
    assignee: "Bilal Ahmed",
    due: day("2026-12-14"),
    createdOn: day("2026-12-07"),
    estimateMinutes: 180,
    label: { name: "Capacity", color: "1" },
  },
  {
    id: "vst-102",
    key: "VST-102",
    title: "Reconcile Brightline Web milestone deliverables",
    status: "in_progress",
    priority: "medium",
    assignee: "Sana Tariq",
    due: day("2026-12-16"),
    createdOn: day("2026-12-08"),
    estimateMinutes: 120,
    label: { name: "Delivery", color: "7" },
  },
  {
    id: "vst-103",
    key: "VST-103",
    title: "Draft January onboarding staffing request",
    status: "todo",
    priority: "medium",
    assignee: "Omar Farooq",
    due: day("2026-12-21"),
    createdOn: day("2026-12-09"),
    estimateMinutes: 90,
    label: { name: "Staffing", color: "3" },
  },
  {
    id: "vst-104",
    key: "VST-104",
    title: "Archive signed W5 closed-week snapshot",
    status: "done",
    priority: "low",
    assignee: "Nadia Khan",
    createdOn: day("2026-12-05"),
    label: { name: "Snapshot", color: "2" },
  },
];

export const studioListGroups: readonly { id: TaskStatus; label: string }[] = [
  { id: "in_progress", label: "In progress" },
  { id: "todo", label: "Todo" },
  { id: "done", label: "Done" },
];

export const studioBoardStatuses: readonly TaskStatus[] = [
  "todo",
  "in_progress",
  "in_review",
];

export const studioBoardTasks: readonly StudioTaskFixture[] = [
  {
    id: "vst-201",
    key: "VST-201",
    title: "Prepare W4 allocation handoff notes",
    status: "todo",
    priority: "medium",
    assignee: "Omar Farooq",
    due: day("2026-12-18"),
    createdOn: day("2026-12-09"),
    estimateMinutes: 90,
    label: { name: "Staffing", color: "3" },
  },
  {
    id: "vst-202",
    key: "VST-202",
    title: "Review Northwind Portal architecture sign-off",
    status: "in_progress",
    priority: "high",
    assignee: "Bilal Ahmed",
    due: day("2026-12-13"),
    createdOn: day("2026-12-07"),
    estimateMinutes: 150,
    subtasks: { done: 2, total: 3 },
    label: { name: "Client review", color: "1" },
  },
  {
    id: "vst-203",
    key: "VST-203",
    title: "Validate Brightline Web accessibility audit",
    status: "in_review",
    priority: "urgent",
    assignee: "Sana Tariq",
    due: day("2026-12-12"),
    createdOn: day("2026-12-08"),
    estimateMinutes: 120,
    label: { name: "Quality", color: "7" },
  },
];

export interface StudioPanelProperty {
  id: string;
  label: string;
  value: string;
  kind: "status" | "person" | "text" | "date" | "label";
  tone?: StatusLabelTone;
  date?: BusinessDate;
  chipColor?: LabelChipColor;
}

export const studioPanelProperties: readonly StudioPanelProperty[] = [
  {
    id: "status",
    label: "Status",
    value: "In progress",
    kind: "status",
    tone: "info",
  },
  {
    id: "owner",
    label: "Owner",
    value: "Bilal Ahmed",
    kind: "person",
  },
  {
    id: "client",
    label: "Client",
    value: "Northwind Logistics",
    kind: "text",
  },
  {
    id: "target",
    label: "Target date",
    value: "18 Dec",
    kind: "date",
    date: day("2026-12-18"),
  },
  {
    id: "label",
    label: "Label",
    value: "Vulto Studio",
    kind: "label",
    chipColor: "1",
  },
];
