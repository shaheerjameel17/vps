import { people, tenancy } from "@vps/contracts";
import {
  messageOf,
  useActiveMembership,
  useApiQuery,
  useCommand,
} from "@vps/api-client/react";
import {
  InlineAlert,
  ObjectPage,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
  StatusLabel,
} from "@vps/ui";
import { useState } from "react";

/** One person, at `/m/{public id}` (PRD-008 §4 and §7). */
export function PersonPage({ publicId }: { publicId: string }) {
  const person = useApiQuery(people.person, { publicId });
  const { capabilities, personPublicId } = useActiveMembership();
  const update = useCommand(tenancy.updatePerson);
  const [error, setError] = useState<string | null>(null);
  const mayRename =
    capabilities.includes("tenancy.members.manage") || personPublicId === publicId;

  async function rename(fullName: string): Promise<void> {
    setError(null);
    try {
      await update({ personId: person.id, fullName });
    } catch (caught) {
      setError(messageOf(caught));
    }
  }

  return (
    <ObjectPage
      title={person.fullName}
      {...(mayRename
        ? {
            onTitleChange: (title: string) => void rename(title),
            editTitleLabel: "Edit name",
          }
        : {})}
      titleMeta={
        <StatusLabel tone={person.status === "active" ? "success" : "neutral"}>
          {person.status === "active" ? "Active" : "Inactive"}
        </StatusLabel>
      }
      panel={
        <PanelStack>
          <PanelSection title="Properties">
            <PropertyList aria-label="Properties">
              <PropertyRow label="Work email" value={person.workEmail ?? undefined} />
              <PropertyRow
                label="Employment"
                value={person.employmentType === "employee" ? "Employee" : "Contractor"}
              />
              <PropertyRow label="Start date" value={dayText(person.startDate)} />
              {person.endDate ? (
                <PropertyRow label="Last day" value={dayText(person.endDate)} />
              ) : null}
            </PropertyList>
          </PanelSection>
        </PanelStack>
      }
    >
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
    </ObjectPage>
  );
}

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const dayText = (day: string | null) =>
  day ? dayFormat.format(new Date(`${day}T00:00:00Z`)) : undefined;
