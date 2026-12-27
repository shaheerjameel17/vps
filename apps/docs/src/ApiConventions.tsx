// Guides / API conventions (Linear ENG-006 §19.7; PLT-84). The rules every public component of
// @vps/ui follows, each with one example, and the shared types they use. Token variables
// only, so the page follows the toolbar.
import { color, space, type } from "@vps/ui";
import type { CSSProperties } from "react";
import { Section, styles, textStyle } from "./foundation-page";

export interface Convention {
  /** A stable id for the row, for tests. */
  id: string;
  rule: string;
  example: string;
  /** Set while the code does not follow the rule yet: the issue that brings it in. */
  pending?: string;
}

/** ENG-006 §19.7, one row per rule. */
export const conventions: readonly Convention[] = [
  {
    id: "own-types",
    rule: "No React Aria type appears in a public type. Ids are strings. Import every type from @vps/ui.",
    example: `import type { Key, Selection } from "@vps/ui";\n\nconst open = (key: Key) => navigate(\`/tasks/\${key}\`);`,
  },
  {
    id: "single-selection",
    rule: "Single selection is selectedKey and onSelectionChange(key).",
    example: `<Select\n  label="Status"\n  options={statuses}\n  selectedKey={status}\n  onSelectionChange={setStatus}\n/>`,
  },
  {
    id: "multiple-selection",
    rule: 'Multiple selection is selectedKeys and onSelectionChange(Set<string>). selectedKeys also takes "all".',
    example: `const [checked, setChecked] = useState<Selection>(new Set());\n\n<Table selectionMode="multiple" selectedKeys={checked} onSelectionChange={setChecked}>`,
  },
  {
    id: "activation",
    rule: "Activation is onAction(key): a row, a card, a menu item or an inbox item. Exception: item-level actions that carry no key may use onAction: () => void.",
    example: `<Table aria-label="Tasks" onAction={(key) => openTask(key)}>`,
  },
  {
    id: "description",
    rule: "Body text is description.",
    example: `<InlineAlert\n  tone="warning"\n  title="Three days are unfilled"\n  description="Fill them before you submit the week."\n/>`,
  },
  {
    id: "dismiss",
    rule: "Inline things close with onDismiss. Overlays open and close with onOpenChange.",
    example: `<Banner description="Sync is paused." onDismiss={hide} />\n<Dialog title="Rename project" isOpen={isOpen} onOpenChange={setOpen} />`,
  },
  {
    id: "pending",
    rule: "Busy is isPending; loadingLabel names the thing only and empty content uses renderEmptyState().",
    example: `<Button variant="primary" isPending={isSaving}>Save</Button>\n<Combobox label="Owner" items={items} isPending={isLoading} loadingLabel="people" renderEmptyState={() => <p>No matches</p>} />`,
  },
  {
    id: "person-and-label",
    rule: "People are { name, avatarSrc? } (Person). Labels are { name, color } (LabelValue).",
    example: `<BoardCard\n  assignee={{ name: "Ada Lovelace", avatarSrc: photo }}\n  labels={[{ name: "Finance", color: "3" }]}\n  …\n/>`,
  },
  {
    id: "heading-level",
    rule: "Heading levels are 2 to 4 (HeadingLevel). Only EmptyState, ErrorState and NoPermissionState also take 1, for a page that shows nothing else.",
    example: `<EmptyState headingLevel={3} icon={Inbox} title="No tasks yet" description="…" />`,
  },
  {
    id: "provider",
    rule: "Platform, locale, the clock and the router come from one provider, never from per-component props. A link takes an href, not a router component.",
    example: `<VultoProvider locale="en-GB" navigate={navigate} useHref={useHref}>\n  <App />\n</VultoProvider>`,
  },
  {
    id: "dates",
    rule: "Business dates are typed YYYY-MM-DD values, and invalid input never throws during render.",
    example: `const due = parseBusinessDate(task.dueDate); // null if it is not a day\n{due ? <DateChip date={due} /> : null}`,
  },
];

export interface SharedType {
  name: string;
  shape: string;
}

/** The types of packages/ui/src/types.ts, as a consumer writes them. */
export const sharedTypes: readonly SharedType[] = [
  { name: "Key", shape: "string" },
  { name: "Selection", shape: `"all" | Set<string>` },
  { name: "SortDirection", shape: `"ascending" | "descending"` },
  { name: "SortDescriptor", shape: "{ column: Key; direction: SortDirection }" },
  {
    name: "Placement",
    shape: `"top" | "bottom" | "start" | "end", alone or with an alignment: "bottom start", "end top"`,
  },
  { name: "ValidationResult", shape: "string | string[] | true | null | undefined" },
  { name: "ValidationBehavior", shape: `"native" | "aria"` },
  { name: "Person", shape: "{ name: string; avatarSrc?: string }" },
  { name: "LabelValue", shape: "{ name: string; color?: LabelChipColor }" },
  { name: "HeadingLevel", shape: "2 | 3 | 4" },
  { name: "BusinessDate", shape: "a YYYY-MM-DD string from parseBusinessDate" },
  { name: "DayMark", shape: "{ date: BusinessDate; label: string }" },
  { name: "Instant", shape: "Date | number | ISO 8601 text with Z or an offset" },
  { name: "RouterOptions", shape: "{ replace?: boolean; state?: unknown }" },
  { name: "ColumnSize", shape: "number | `${number}` | `${number}%` | `${number}fr`" },
];

const local = {
  code: {
    margin: 0,
    whiteSpace: "pre-wrap",
    fontFamily: "var(--docs-font-mono)",
    ...textStyle(type.mono),
    color: color.text.primary,
  },
  pending: { display: "block", marginTop: space["4"], color: color.text.muted },
  rule: { ...styles.cell, height: "auto", verticalAlign: "top", width: "40%" },
  cell: { ...styles.cell, height: "auto", verticalAlign: "top" },
} satisfies Record<string, CSSProperties>;

export function ApiConventionsPage() {
  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>API conventions</h1>
        <p style={styles.note}>
          Every public component of @vps/ui follows these rules. They are in Linear
          ENG-006 §19.7.
        </p>
      </header>
      <Section id="api-rules" title="Rules" note="One example for each rule.">
        <table aria-label="API conventions" style={styles.table}>
          <thead>
            <tr>
              <th scope="col" style={styles.headCell}>
                Rule
              </th>
              <th scope="col" style={styles.headCell}>
                Example
              </th>
            </tr>
          </thead>
          <tbody>
            {conventions.map((convention) => (
              <tr key={convention.id} data-convention={convention.id}>
                <th scope="row" style={local.rule}>
                  {convention.rule}
                  {convention.pending ? (
                    <span style={local.pending}>Comes with {convention.pending}.</span>
                  ) : null}
                </th>
                <td style={local.cell}>
                  <pre style={local.code}>
                    <code>{convention.example}</code>
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section
        id="api-types"
        title="Shared types"
        note="Import them from @vps/ui. Components map them to React Aria inside the package."
      >
        <table aria-label="Shared types" style={styles.table}>
          <thead>
            <tr>
              <th scope="col" style={styles.headCell}>
                Type
              </th>
              <th scope="col" style={styles.headCell}>
                Shape
              </th>
            </tr>
          </thead>
          <tbody>
            {sharedTypes.map((shared) => (
              <tr key={shared.name} data-type={shared.name}>
                <th scope="row" style={local.cell}>
                  <code style={local.code}>{shared.name}</code>
                </th>
                <td style={local.cell}>
                  <code style={local.code}>{shared.shape}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </main>
  );
}
