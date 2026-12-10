// Components / Keycap (PLT-59). A quiet key, or a row of keys (Linear ENG-006 §14.3,
// §14.4; PRD-008 §5 for the shortcuts).
import { Keycap, VultoProvider } from "@vps/ui";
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

/** Notation and what it shows on each platform. */
const examples = [
  ["C", "Create"],
  ["Shift+C", "A chord: keys pressed together"],
  ["Mod+K", "Mod is ⌘ on a Mac and Ctrl elsewhere"],
  ["Mod+Shift+P", "Several modifiers"],
  ["G then P", "A sequence: one key, then the next"],
  ["⌘+⌥+⌃+⇧", "Modifier glyphs, as written"],
  ["Esc", "Named keys"],
] as const;

export function KeycapMatrix() {
  return (
    <SimpleTable
      label="Keycaps by platform"
      columns={["Notation", "Mac", "Windows and Linux", "Use"]}
      rows={examples.map(([keys, use]) => [
        <code key="n">{keys}</code>,
        <VultoProvider key="m" platform="mac">
          <Keycap keys={keys} />
        </VultoProvider>,
        <VultoProvider key="o" platform="other">
          <Keycap keys={keys} />
        </VultoProvider>,
        use,
      ])}
    />
  );
}

export function KeycapPage() {
  return (
    <ComponentPage
      title="Keycap"
      summary="One key, a chord or a sequence, drawn as quiet keycaps. Used in tooltips and menus; never on a button."
      links="Linear ENG-006 §14.3, §14.4 · PRD-008 §5 (the keyboard map) · PLT-29"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="Show the shortcut for an action wherever the action is offered: in its tooltip, in a menu row, in the shortcut help."
      >
        <SpecimenRow label="in a tooltip">
          <Keycap keys="Mod+K" />
          <Keycap keys="G then P" />
        </SpecimenRow>
      </Section>

      <Section
        id="anatomy"
        title="Anatomy"
        note="Each key is a small rounded box. Between the steps of a sequence the word 'then' sits in muted text."
      >
        <SimpleTable
          label="Anatomy"
          columns={["Part", "What it is"]}
          rows={[
            [
              "Key",
              "bg.subtle, a hairline, radius.mark, text.secondary, Geist Mono (type.mono).",
            ],
            ["Then", "type.meta in text.muted, between the steps of a sequence."],
            ["Group", "Carries the spoken name, such as 'Command K'."],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Notation and platforms"
        note="Write Mod for the modifier of the platform: ⌘ on a Mac, Ctrl elsewhere. The component detects the platform; VultoProvider can set it for an app, a docs page or a test."
      >
        <KeycapMatrix />
        <Code>{`<Keycap keys="Mod+K" />
<Keycap keys="G then P" />`}</Code>
      </Section>

      <Section
        id="states"
        title="States"
        note="A keycap is not interactive, so it has one state. It has no hover, pressed or focus styling."
      />

      <Section id="keyboard" title="Keyboard">
        <BulletList items={["Not focusable. It describes keys; it is not one."]} />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            "The group is named in words, 'Command K' or 'G then P', and the glyphs are hidden from assistive technology.",
            "Keycaps use the mono face because the sans face has no ⌘ ⌥ ⇧ glyphs (ENG-006 §14.3).",
            "Text on the key meets 4.5:1 on its fill in both themes.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Write shortcuts as in the keyboard map: G then P, Mod+K.",
            "Use Mod, so the right key shows on each platform.",
          ]}
          dontItems={[
            "Put a keycap on a button face.",
            "Type ⌘ for a shortcut that must work on Windows.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed uses={tokensUsedIn(stylesheetOf("Keycap"))} />
      </Section>
    </ComponentPage>
  );
}
