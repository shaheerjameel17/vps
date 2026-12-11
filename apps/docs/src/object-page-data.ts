// Fictional Vulto Studio fixtures shared by Patterns / Object page and Patterns / Peek (PLT-53).
import type {
  BusinessDate,
  Instant,
  LabelChipColor,
  Priority,
  TaskStatus,
} from "@vps/ui";
import { day } from "./day";

export interface ObjectComment {
  id: string;
  author: string;
  /** Instant rendered via formatRelativeTime / formatFullTime against docsNow. */
  createdAt: Instant;
  kind: "comment" | "activity";
  body: string;
}

export interface ObjectRelation {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  relation: "Blocks" | "Blocked by" | "Related";
}

export interface ObjectLabel {
  id: string;
  name: string;
  color: LabelChipColor;
}

export interface StudioObjectTask {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  assignee: string;
  dueDate: BusinessDate;
  estimate: string;
  project: string;
  client: string;
  milestone: string;
  description: readonly string[];
  labels: readonly ObjectLabel[];
  relations: readonly ObjectRelation[];
  comments: readonly ObjectComment[];
}

export const studioAssigneeOptions = [
  { id: "ayesha", label: "Ayesha Khan" },
  { id: "bilal", label: "Bilal Tariq" },
  { id: "nadia", label: "Nadia Hussain" },
  { id: "sana", label: "Sana Malik" },
] as const;

export const studioStatusOptions: readonly { id: TaskStatus; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "in_review", label: "In review" },
  { id: "done", label: "Done" },
];

export const studioPriorityOptions: readonly { id: Priority; label: string }[] = [
  { id: "urgent", label: "Urgent" },
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
  { id: "none", label: "No priority" },
];

export const studioObjectTasks: readonly StudioObjectTask[] = [
  {
    id: "del-214",
    key: "DEL-214",
    title: "Migrate client billing export to multi-currency ledger",
    status: "in_progress",
    priority: "high",
    assignee: "Ayesha Khan",
    dueDate: day("2026-12-11"),
    estimate: "6 h 30 m",
    project: "Q4 Platform Audit",
    client: "Northbridge Advisory",
    milestone: "Phase 2 — Billing cutover",
    description: [
      "Replace the single-currency CSV export with ledger-backed line items in minor units so Northbridge Advisory can reconcile GBP, EUR and USD engagements without manual FX adjustments.",
      "Keep the existing invoice reference column unchanged for downstream accounting imports and verify that rounded totals match the approved statement of work.",
    ],
    labels: [
      { id: "billing", name: "Billing", color: "1" },
      { id: "backend", name: "Backend", color: "7" },
      { id: "client", name: "Client-facing", color: "3" },
    ],
    relations: [
      {
        id: "del-198",
        key: "DEL-198",
        title: "Lock FX snapshot date rules with finance",
        status: "done",
        relation: "Blocked by",
      },
      {
        id: "del-219",
        key: "DEL-219",
        title: "Run parallel invoice dry-run for December close",
        status: "todo",
        relation: "Blocks",
      },
      {
        id: "del-205",
        key: "DEL-205",
        title: "Document multi-currency export schema for partner ops",
        status: "in_review",
        relation: "Related",
      },
    ],
    comments: [
      {
        id: "c-1",
        author: "Bilal Tariq",
        createdAt: new Date(2026, 11, 8, 16, 20),
        kind: "activity",
        body: "Moved status from To do to In progress and linked DEL-198 as a prerequisite.",
      },
      {
        id: "c-2",
        author: "Nadia Hussain",
        createdAt: new Date(2026, 11, 9, 10, 15),
        kind: "comment",
        body: "Finance confirmed that credit notes should carry the original invoice exchange rate rather than the settlement date rate. Added a regression fixture for EUR credit memos.",
      },
      {
        id: "c-3",
        author: "Ayesha Khan",
        createdAt: new Date(2026, 11, 9, 13, 40),
        kind: "comment",
        body: "Updated the minor-unit rounding check and verified totals against the November sample batch. Ready for partner ops review once the dry-run script lands.",
      },
    ],
  },
  {
    id: "del-219",
    key: "DEL-219",
    title: "Run parallel invoice dry-run for December close",
    status: "todo",
    priority: "urgent",
    assignee: "Bilal Tariq",
    dueDate: day("2026-12-08"),
    estimate: "4 h",
    project: "Q4 Platform Audit",
    client: "Northbridge Advisory",
    milestone: "Phase 2 — Billing cutover",
    description: [
      "Execute both the legacy export and the new multi-currency ledger export against the November closing snapshot and confirm zero variance across all 14 active retainers.",
    ],
    labels: [
      { id: "billing", name: "Billing", color: "1" },
      { id: "qa", name: "Verification", color: "8" },
    ],
    relations: [
      {
        id: "del-214",
        key: "DEL-214",
        title: "Migrate client billing export to multi-currency ledger",
        status: "in_progress",
        relation: "Blocked by",
      },
    ],
    comments: [
      {
        id: "c-219-1",
        author: "Sana Malik",
        createdAt: new Date(2026, 11, 9, 11, 30),
        kind: "comment",
        body: "Staging database snapshot from 30 Nov is refreshed and isolated for the comparison run.",
      },
    ],
  },
  {
    id: "del-205",
    key: "DEL-205",
    title: "Document multi-currency export schema for partner ops",
    status: "in_review",
    priority: "medium",
    assignee: "Nadia Hussain",
    dueDate: day("2026-12-16"),
    estimate: "2 h 30 m",
    project: "Q4 Platform Audit",
    client: "Northbridge Advisory",
    milestone: "Phase 2 — Billing cutover",
    description: [
      "Publish column definitions, ISO currency codes, and minor-unit scaling rules for the operations team handling client billing handoffs.",
    ],
    labels: [{ id: "docs", name: "Operations", color: "9" }],
    relations: [
      {
        id: "del-214",
        key: "DEL-214",
        title: "Migrate client billing export to multi-currency ledger",
        status: "in_progress",
        relation: "Related",
      },
    ],
    comments: [],
  },
  {
    id: "del-222",
    key: "DEL-222",
    title: "Confirm production cutover window with client IT",
    status: "backlog",
    priority: "low",
    assignee: "Sana Malik",
    dueDate: day("2026-12-22"),
    estimate: "1 h 30 m",
    project: "Q4 Platform Audit",
    client: "Northbridge Advisory",
    milestone: "Phase 3 — Rollout",
    description: [
      "Agree on a low-traffic maintenance window for switching the scheduled export job and confirm rollback contacts with Northbridge IT.",
    ],
    labels: [{ id: "client", name: "Client-facing", color: "3" }],
    relations: [],
    comments: [],
  },
];

export const longDescriptionParagraphs: readonly string[] = [
  "Replace the single-currency CSV export with ledger-backed line items in minor units so Northbridge Advisory can reconcile GBP, EUR and USD engagements without manual FX adjustments. Every exported row must preserve the canonical engagement identifier, the billing period start and end dates, and the immutable exchange rate snapshot captured when the invoice was issued.",
  "Keep the existing invoice reference column unchanged for downstream accounting imports and verify that rounded totals match the approved statement of work. Where a retainer spans multiple cost centres, allocate the fractional remainder deterministically to the largest line item so the sum of split lines always equals the invoice header total.",
  "Before cutover, run a side-by-side comparison across the previous three monthly closes, archive the reconciliation report with delivery leadership, and confirm that credit notes, write-offs and mid-month rate revisions appear in the same ledger sequence as billed time entries.",
];
