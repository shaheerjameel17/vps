import { delivery } from "@vps/contracts";
import type { QueryResult } from "@vps/api-client";
import { taskStatusLabels, type BusinessDate, type StatusLabelTone } from "@vps/ui";

export type Project = QueryResult<typeof delivery.project>;
export type ProjectRow = QueryResult<typeof delivery.projects>["items"][number];
export type TaskRow = QueryResult<typeof delivery.tasks>["items"][number];
export type TaskStatus = TaskRow["status"];

/** The server sends dates as text in this form (ARC-004 §3). */
export const day = (date: string) => date as BusinessDate;

export const projectStatuses: Record<
  ProjectRow["status"],
  { label: string; tone: StatusLabelTone }
> = {
  tentative: { label: "Tentative", tone: "attention" },
  confirmed: { label: "Confirmed", tone: "info" },
  active: { label: "Active", tone: "success" },
  on_hold: { label: "On hold", tone: "warning" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const isClosed = ({ status }: { status: ProjectRow["status"] }) =>
  status === "completed" || status === "cancelled";

const billingModelLabels: Record<ProjectRow["billingModel"], string> = {
  fixed_fee: "Fixed fee",
  time_and_materials: "Time and materials",
  retainer: "Retainer",
  dedicated_team: "Dedicated team",
  non_billable: "Non-billable",
};
export const billingModels = delivery.billingModels.map((id) => ({
  id,
  label: billingModelLabels[id],
}));
export const billingModelText = (model: ProjectRow["billingModel"]) =>
  billingModelLabels[model];

/** A cancelled task moves on only once it is restored (DOM-005 §4). */
export const taskStatusOptions = delivery.taskStatuses.map((id) => ({
  id,
  label: taskStatusLabels[id],
}));
export const priorityOptions = [
  { id: "none", label: "None" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
] as const;

const currencyNames = new Intl.DisplayNames("en-GB", { type: "currency" });
export const currencies = Intl.supportedValuesOf("currency").map((code) => ({
  id: code,
  label: `${code} · ${currencyNames.of(code) ?? code}`,
}));
export const timeZones = [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])].map(
  (zone) => ({ id: zone, label: zone.replaceAll("_", " ") }),
);

/** "Harbour Audit" is "HARB": something to start with, which a person may change. */
export const codeFor = (name: string) =>
  name
    .toUpperCase()
    .replaceAll(/[^A-Z0-9]/g, "")
    .slice(0, 4);
