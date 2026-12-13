// Components / Spinner (PLT-117, A-31). Standalone docs page and props table.
import { Spinner } from "@vps/ui";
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
import { stack } from "./states-examples";

export function SpinnerPage() {
  return (
    <ComponentPage
      title="Spinner"
      summary="A compact loading indicator for a small area such as a table cell. Named, and does not announce itself."
      links="Linear ENG-006 §6, §19.4 · PLT-59 · PLT-83 · PLT-117 (A-31)"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="Use Spinner inside small regions where skeleton rows do not fit, so many cells do not announce simultaneously. For a whole region that should announce politely, use LoadingState."
      >
        <SpecimenRow label="Default">
          <Spinner label="the estimate" />
        </SpecimenRow>
      </Section>

      <Section id="props" title="Props" note="SpinnerProps exported from @vps/ui.">
        <SimpleTable
          label="Spinner props"
          columns={["Prop", "Type", "Default", "Description"]}
          rows={[
            [
              <code key="label">label</code>,
              <code key="label-t">string</code>,
              "required",
              'What is loading, read after "Loading": e.g. "the estimate".',
            ],
            [
              <code key="size">size</code>,
              <code key="size-t">&quot;sm&quot; | &quot;md&quot; | &quot;lg&quot;</code>,
              <code key="size-d">&quot;md&quot;</code>,
              "Icon size token for the spinner SVG.",
            ],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Sizes"
        note="Match the size to surrounding text or icons."
      >
        <div style={stack}>
          <SpecimenRow label="Small (sm)">
            <Spinner label="the estimate" size="sm" />
          </SpecimenRow>
          <SpecimenRow label="Medium (md)">
            <Spinner label="the estimate" size="md" />
          </SpecimenRow>
          <SpecimenRow label="Large (lg)">
            <Spinner label="the estimate" size="lg" />
          </SpecimenRow>
        </div>
        <Code>{`<Spinner label="the estimate" size="sm" />
<Spinner label="the panel" size="md" />`}</Code>
      </Section>

      <Section
        id="states"
        title="States"
        note="Spinner has one visual state. Under reduced motion it stops turning and pulses."
      />

      <Section id="keyboard" title="Keyboard">
        <BulletList items={["Not focusable. It is a status graphic, not a control."]} />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            'The outer box has role="img" and aria-label="Loading <label>".',
            "The inner SVG is aria-hidden and not focusable.",
            "Does not create a live region; use LoadingState when a region should announce politely.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Use for small areas such as a table cell or inline value.",
            "Name what is loading, not the word spinner.",
          ]}
          dontItems={[
            "Do not use a spinner in place of Skeleton for a list or table.",
            "Do not render a spinner without a clear label.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed uses={tokensUsedIn(stylesheetOf("Spinner"))} />
      </Section>
    </ComponentPage>
  );
}
