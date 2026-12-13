// Components / Skeleton (PLT-117, A-31). Standalone docs page and props table.
import { Skeleton } from "@vps/ui";
import { stylesheetOf, tokensUsedIn } from "./component-data";
import {
  BulletList,
  Code,
  ComponentPage,
  DoDont,
  Section,
  SimpleTable,
  SpecimenRow,
  TokensUsed,
} from "./component-page";
import { Frame, stack } from "./states-examples";

export function SkeletonPage() {
  return (
    <ComponentPage
      title="Skeleton"
      summary="Placeholder rows for a single part of a view that loads on its own, such as a board column. Named, and does not announce itself."
      links="Linear ENG-006 §5, §6, §7 · PLT-71 · PLT-83 · PLT-117 (A-31)"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="Use Skeleton when a secondary region loads independently and you want a named placeholder without adding a live-region announcement. For a whole list or table, use LoadingState."
      >
        <Frame>
          <Skeleton label="tasks in Todo" rows={3} />
        </Frame>
      </Section>

      <Section id="props" title="Props" note="SkeletonProps exported from @vps/ui.">
        <SimpleTable
          label="Skeleton props"
          columns={["Prop", "Type", "Default", "Description"]}
          rows={[
            [
              <code key="label">label</code>,
              <code key="label-t">string</code>,
              "required",
              'What is loading, read after "Loading": e.g. "tasks in Todo".',
            ],
            [
              <code key="shape">shape</code>,
              <code key="shape-t">&quot;list&quot; | &quot;table&quot;</code>,
              <code key="shape-d">&quot;list&quot;</code>,
              "Row layout: list (glyph, title, chip) or table (four cells).",
            ],
            [
              <code key="rows">rows</code>,
              <code key="rows-t">number</code>,
              <code key="rows-d">6</code>,
              "Number of placeholder rows to render.",
            ],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Shapes"
        note="Match the shape to the content that will replace it."
      >
        <div style={stack}>
          <SpecimenRow label="List">
            <Frame>
              <Skeleton label="tasks in Todo" shape="list" rows={2} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Table">
            <Frame>
              <Skeleton label="people" shape="table" rows={2} />
            </Frame>
          </SpecimenRow>
        </div>
        <Code>{`<Skeleton label="tasks in Todo" shape="list" rows={3} />
<Skeleton label="people" shape="table" rows={4} />`}</Code>
      </Section>

      <Section
        id="states"
        title="States"
        note="Skeleton has one visual state. Under reduced motion the shimmer stops."
      />

      <Section id="keyboard" title="Keyboard">
        <BulletList items={["Not focusable. It is a placeholder, not a control."]} />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            'The outer container has role="img" and aria-label="Loading <label>".',
            "Each placeholder row is marked aria-hidden so assistive technology skips the decorative bars.",
            "Does not create a live region; use LoadingState when the region should announce politely.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Name the content that is loading (tasks, people, comments).",
            "Match row shape and count to the layout it replaces.",
          ]}
          dontItems={[
            "Do not use Skeleton where LoadingState belongs for a whole view.",
            "Do not replace content that is already on screen while refreshing.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed uses={tokensUsedIn(stylesheetOf("Skeleton"))} />
      </Section>
    </ComponentPage>
  );
}
