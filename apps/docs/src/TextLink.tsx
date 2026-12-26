// Components / Text link (PLT-152; Linear ENG-006 §22.5). The usage page and the specimens the
// stories share.
import {
  color,
  Icon,
  Link,
  PropertyList,
  PropertyRow,
  TextLink,
  type,
  type TextLinkVariant,
} from "@vps/ui";
import { stylesheetOf } from "./component-data";
import {
  SpecimenRow,
  StateMatrix,
  ThemePair,
  UsagePage,
  type MatrixState,
} from "./component-page";
import { textStyle } from "./foundation-page";
import { SectionFrame } from "./PanelSection";

/** Inline: in a sentence, and to another site. */
export function LinkSentence() {
  return (
    <p style={{ margin: 0, color: color.text.primary, ...textStyle(type.reading) }}>
      The estimate comes from <TextLink href="#/projects/harbour">Harbour audit</TextLink>{" "}
      and follows the{" "}
      <TextLink href="https://example.com/terms" isExternal>
        client&apos;s terms
      </TextLink>
      .
    </p>
  );
}

/** Standalone: the value of a property. */
export function LinkProperties({ name }: { name: string }) {
  return (
    <SectionFrame>
      <PropertyList aria-label={name}>
        <PropertyRow label="Project" valueText="Harbour audit">
          <TextLink variant="standalone" href="#/projects/harbour">
            Harbour audit
          </TextLink>
        </PropertyRow>
        <PropertyRow label="Contract" valueText="Statement of work">
          <TextLink variant="standalone" href="https://example.com/sow" isExternal>
            Statement of work
          </TextLink>
        </PropertyRow>
      </PropertyList>
    </SectionFrame>
  );
}

const linkRows: readonly TextLinkVariant[] = ["inline", "standalone"];
const linkStates: readonly MatrixState[] = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
];

export function TextLinkStateMatrix({ name = "Text link states" }: { name?: string }) {
  return (
    <StateMatrix
      label={name}
      rows={linkRows}
      states={linkStates}
      target=".vps-text-link"
      render={(row, state) => (
        <TextLink variant={row as TextLinkVariant} href={`#/${row}/${state}`}>
          {`Harbour audit, ${row}`}
        </TextLink>
      )}
    />
  );
}

/** Both forms where they are used, and every state, in Light and Dark. */
export function TextLinksInBothThemes() {
  return (
    <ThemePair>
      {(theme) => (
        <>
          <LinkSentence />
          <LinkProperties name={`Properties, ${theme}`} />
          <TextLinkStateMatrix name={`Text link states, ${theme}`} />
        </>
      )}
    </ThemePair>
  );
}

export function TextLinkPage() {
  return (
    <UsagePage
      title="Text link"
      summary="Text that goes to a page: in a sentence, or on its own as a value or an entry of a list."
      links="Linear ENG-006 §8, §19.7, §22.5 · ADR-013 · PLT-145 · PLT-152"
      purposeNote="Use it wherever a name leads to the thing it names. It takes an href, and VultoProvider's navigate makes it change the page without a reload."
      purpose={<LinkSentence />}
      anatomy={[
        ["Text", "Says where the link goes, also when it is read on its own."],
        [
          "Underline",
          "Always on an inline link, so colour is not the only sign. On a standalone link it shows on hover and focus.",
        ],
        [
          "External icon",
          "Only with isExternal. Decorative: a screen reader hears “opens in a new tab”.",
        ],
      ]}
      variantsNote="Inline is text.link and underlined. Standalone is text.primary and quiet. Either can be external. A visited link looks the same as any other."
      variants={
        <>
          <SpecimenRow label="inline">
            <LinkSentence />
          </SpecimenRow>
          <SpecimenRow label="standalone">
            <LinkProperties name="Standalone links" />
          </SpecimenRow>
        </>
      }
      statesNote="Default, hover, pressed and focus-visible."
      states={<TextLinkStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus to the link."],
        ["Enter", "Goes to the page."],
      ]}
      accessibility={[
        "A real link: it can be copied, opened in a new tab and found in a list of links.",
        "Text holds 4.5:1 and the focus ring 3:1 on every surface in both themes.",
        "Touch screens get a 44 px target for a standalone link. A link in a sentence keeps the line height.",
      ]}
      doItems={[
        "Name the thing it goes to: Harbour audit.",
        "Pass an href; the router comes from VultoProvider.",
        "Set isExternal for another site.",
      ]}
      dontItems={[
        "Use it for an action; that is a Button.",
        "Write “click here” or “read more”.",
        <>
          Import <code>Link</code> for this. In @vps/ui, <code>Link</code> is the chain
          icon <Icon icon={Link} size="sm" color="muted" /> for “Copy link”, and{" "}
          <code>TextLink</code> is the link.
        </>,
      ]}
      stylesheets={[stylesheetOf("TextLink")]}
    />
  );
}
