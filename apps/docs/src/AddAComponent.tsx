// Guides / Add a component (Linear PLT-90). End-to-end checklist for adding a component
// to @vps/ui and apps/docs. Token variables only, so the page follows the toolbar.
import { border, color, radius, space, type } from "@vps/ui";
import type { CSSProperties } from "react";
import { Section, styles, textStyle } from "./foundation-page";

const local = {
  block: {
    margin: 0,
    padding: space["12"],
    backgroundColor: color.bg.subtle,
    border: `${border.width.default} solid ${color.border.subtle}`,
    borderRadius: radius.card,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    fontFamily: "var(--docs-font-mono)",
    ...textStyle(type.mono),
    color: color.text.primary,
  },
  inlineCode: {
    fontFamily: "var(--docs-font-mono)",
    ...textStyle(type.mono),
    color: color.text.primary,
  },
  list: {
    margin: 0,
    paddingLeft: space["20"],
    display: "grid",
    gap: space["8"],
  },
  subhead: {
    ...textStyle(type.label),
    margin: `${space["12"]} 0 ${space["6"]}`,
    color: color.text.primary,
  },
  tableCell: {
    ...styles.cell,
    height: "auto",
    verticalAlign: "top",
  },
} satisfies Record<string, CSSProperties>;

const stylesImportExample = `/* packages/ui/src/styles.css — cascade order: tokens, base, components */
@import "./components/Banner.css";`;

const iconExample = `import type { RegistryIcon } from "../icons/Icon";
import { Icon, X } from "../icons";

export function DismissIcon() {
  return <Icon icon={X} size="md" color="inherit" />;
}`;

const barrelExample = `// packages/ui/src/components/index.ts
export { Tabs } from "./Tabs";
export type { TabItem, TabsProps } from "./Tabs";`;

const storyPlayExample = `export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onSelectionChange).toHaveBeenCalled();
  },
};`;

const preReviewCommands = `mise exec -- pnpm check
mise exec -- pnpm test
mise exec -- pnpm test:stories
mise exec -- pnpm docs:build
mise exec -- pnpm test:browser
mise exec -- pnpm size`;

const changelogExample = `## Unreleased

### Components

- **<ComponentName>:** one-line summary of what it does and any props worth noting.`;

const guards = [
  {
    name: "Appearance and tokens",
    where: "apps/docs/tests/appearance.test.ts, packages/ui/tests/styles.test.ts",
    catches:
      "Hand-written colours, size/time/font literals, numeric JSX attributes, bare millisecond numbers, CSS imports in .tsx files, stylesheets missing from packages/ui/src/styles.css, and foundation imports outside packages/ui.",
  },
  {
    name: "Module boundaries",
    where: "packages/config/boundaries/dependency-cruiser.mjs (pnpm boundaries)",
    catches:
      "packages/ui importing from apps, server, or feature packages; @vps/ui/internal imported outside apps/docs; React Aria or Lucide imported outside packages/ui; direct lucide-react imports outside packages/ui/src/icons/.",
  },
  {
    name: "Colour contrast",
    where:
      "apps/docs/tests/component-contrast.test.ts, packages/ui/tests/contrast.test.ts, apps/docs/browser-tests/contrast.ts",
    catches:
      "WCAG AA contrast regressions (text below 4.5:1; icons, borders and focus rings below 3:1) in both Light and Dark themes, both statically from CSS rules and in headless Chromium via axe.",
  },
  {
    name: "Public types",
    where: "packages/ui/tests/public-types.test.ts",
    catches:
      "Any React Aria or React Stately type leaking into dist/index.d.ts or any declaration reachable from it.",
  },
  {
    name: "Bundle size budget",
    where: "packages/ui/scripts/size.mjs, packages/ui/size-limit.json (pnpm size)",
    catches:
      "Minified + gzipped size of a form screen, a list screen, a heavy component, the whole package or styles.css exceeding budgetGzip. Raise budgetGzip in size-limit.json only when the growth is intentional.",
  },
] as const;

export function AddAComponentPage() {
  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>Add a component</h1>
        <p style={styles.note}>
          Follow these steps in order when adding a component to{" "}
          <code style={local.inlineCode}>@vps/ui</code>. Design rules live in Linear
          ENG-006; interactive components build on React Aria Components (ADR-013);
          releases and consumption follow ADR-014.
        </p>
      </header>

      <Section
        id="files-and-css"
        title="1. Component file and CSS file naming"
        note="One PascalCase source file and one matching stylesheet under packages/ui/src/components/."
      >
        <ol style={local.list}>
          <li>
            Create{" "}
            <code style={local.inlineCode}>
              packages/ui/src/components/&lt;Name&gt;.tsx
            </code>{" "}
            and{" "}
            <code style={local.inlineCode}>
              packages/ui/src/components/&lt;Name&gt;.css
            </code>{" "}
            (for example <code style={local.inlineCode}>Tabs.tsx</code> +{" "}
            <code style={local.inlineCode}>Tabs.css</code>, or{" "}
            <code style={local.inlineCode}>Banner.tsx</code> +{" "}
            <code style={local.inlineCode}>Banner.css</code>). Small internal helpers use
            camelCase (for example <code style={local.inlineCode}>calloutTone.tsx</code>{" "}
            or <code style={local.inlineCode}>selection.ts</code>).
          </li>
          <li>
            Prefix CSS classes with <code style={local.inlineCode}>.vps-</code> (for
            example <code style={local.inlineCode}>.vps-banner</code> and{" "}
            <code style={local.inlineCode}>.vps-banner__content</code>). Drive interactive
            states with React Aria data attributes (
            <code style={local.inlineCode}>data-hovered</code>,{" "}
            <code style={local.inlineCode}>data-pressed</code>,{" "}
            <code style={local.inlineCode}>data-selected</code>,{" "}
            <code style={local.inlineCode}>data-focus-visible</code>,{" "}
            <code style={local.inlineCode}>data-disabled</code>,{" "}
            <code style={local.inlineCode}>data-invalid</code>).
          </li>
          <li>
            Never import CSS from a <code style={local.inlineCode}>.tsx</code> file.
            Register the stylesheet in{" "}
            <code style={local.inlineCode}>packages/ui/src/styles.css</code> in cascade
            order (tokens, then base primitives, then components).{" "}
            <code style={local.inlineCode}>packages/ui/tests/styles.test.ts</code> fails
            otherwise.
          </li>
        </ol>
        <p style={local.subhead}>Registering the stylesheet:</p>
        <pre style={local.block}>
          <code>{stylesImportExample}</code>
        </pre>
      </Section>

      <Section
        id="tokens-only"
        title="2. Tokens only"
        note="Every visual value comes from semantic tokens; hard-coded literals fail the appearance guards."
      >
        <ol style={local.list}>
          <li>
            In component CSS, use semantic custom properties only:{" "}
            <code style={local.inlineCode}>var(--color-*)</code>,{" "}
            <code style={local.inlineCode}>var(--space-*)</code>,{" "}
            <code style={local.inlineCode}>var(--size-*)</code>,{" "}
            <code style={local.inlineCode}>var(--radius-*)</code>,{" "}
            <code style={local.inlineCode}>var(--type-*)</code>,{" "}
            <code style={local.inlineCode}>var(--border-width-*)</code>,{" "}
            <code style={local.inlineCode}>var(--motion-*)</code>, and{" "}
            <code style={local.inlineCode}>var(--z-*)</code>.
          </li>
          <li>
            In TypeScript and JSX, never write raw colour values, unit strings, numeric
            JSX attributes, or bare millisecond numbers in timers or delay, duration, or
            timeout props. All of these are caught by{" "}
            <code style={local.inlineCode}>apps/docs/tests/appearance.test.ts</code>.
          </li>
          <li>
            If a semantic token is missing, add it to the token JSON sources under{" "}
            <code style={local.inlineCode}>packages/ui/tokens/</code> and regenerate with{" "}
            <code style={local.inlineCode}>
              mise exec -- pnpm --filter @vps/ui tokens:build
            </code>
            .
          </li>
        </ol>
      </Section>

      <Section
        id="icon-registry"
        title="3. Icon registry"
        note="Lucide icons enter the repository only through packages/ui/src/icons/ (ENG-006 §18.4, ADR-013)."
      >
        <ol style={local.list}>
          <li>
            Import icons from <code style={local.inlineCode}>../icons</code> and render
            them with <code style={local.inlineCode}>Icon</code>; import the{" "}
            <code style={local.inlineCode}>RegistryIcon</code> type from{" "}
            <code style={local.inlineCode}>../icons/Icon</code>. Never import{" "}
            <code style={local.inlineCode}>lucide-react</code> directly in a component or
            docs page.
          </li>
          <li>
            To add a new Lucide icon, re-export it from{" "}
            <code style={local.inlineCode}>packages/ui/src/icons/lucide.ts</code> and add
            its source entry to{" "}
            <code style={local.inlineCode}>packages/ui/src/icons/sources.ts</code>.{" "}
            <code style={local.inlineCode}>registry.ts</code> and the icon gallery pick it
            up automatically.
          </li>
        </ol>
        <pre style={local.block}>
          <code>{iconExample}</code>
        </pre>
      </Section>

      <Section
        id="barrel-and-api"
        title="4. Barrel export and public API conventions"
        note="Every export from packages/ui/src/index.ts is a public contract following ENG-006 §19.7."
      >
        <ol style={local.list}>
          <li>
            Re-export the component and its public prop types from{" "}
            <code style={local.inlineCode}>packages/ui/src/components/index.ts</code>{" "}
            (which <code style={local.inlineCode}>packages/ui/src/index.ts</code>{" "}
            exports). Keep docs-only or test-only helpers in{" "}
            <code style={local.inlineCode}>packages/ui/src/internal.ts</code> (stripped
            from published releases per ADR-014).
          </li>
          <li>
            Keep React Aria types private: use the shared types from{" "}
            <code style={local.inlineCode}>packages/ui/src/types.ts</code> (
            <code style={local.inlineCode}>Key</code>,{" "}
            <code style={local.inlineCode}>Selection</code>,{" "}
            <code style={local.inlineCode}>SortDescriptor</code>,{" "}
            <code style={local.inlineCode}>Placement</code>,{" "}
            <code style={local.inlineCode}>Person</code>,{" "}
            <code style={local.inlineCode}>LabelValue</code>,{" "}
            <code style={local.inlineCode}>HeadingLevel</code>,{" "}
            <code style={local.inlineCode}>BusinessDate</code>,{" "}
            <code style={local.inlineCode}>Instant</code>,{" "}
            <code style={local.inlineCode}>ColumnSize</code>). Collection IDs are strings.
          </li>
          <li>
            Match the shared prop vocabulary (see{" "}
            <strong>Guides / API conventions</strong>
            ): <code style={local.inlineCode}>selectedKey</code> /{" "}
            <code style={local.inlineCode}>onSelectionChange(key)</code> for single
            selection, <code style={local.inlineCode}>selectedKeys</code> for
            multi-select, <code style={local.inlineCode}>onAction(key)</code> for
            activation, <code style={local.inlineCode}>description</code> for body copy,{" "}
            <code style={local.inlineCode}>onDismiss</code> for inline dismissal,{" "}
            <code style={local.inlineCode}>onOpenChange</code> for overlays, and{" "}
            <code style={local.inlineCode}>isPending</code> for busy states.
          </li>
          <li>
            Read platform, locale, and clock from{" "}
            <code style={local.inlineCode}>VultoProvider</code> instead of per-component
            props. Accept business dates as{" "}
            <code style={local.inlineCode}>BusinessDate</code> values from{" "}
            <code style={local.inlineCode}>parseBusinessDate</code> and never throw on
            invalid input during render.
          </li>
        </ol>
        <pre style={local.block}>
          <code>{barrelExample}</code>
        </pre>
      </Section>

      <Section
        id="docs-and-stories"
        title="5. Docs page and stories"
        note="Show every variant and state across both themes (Light, Dark) and both densities (Comfortable, Compact)."
      >
        <ol style={local.list}>
          <li>
            Create <code style={local.inlineCode}>apps/docs/src/&lt;Name&gt;.tsx</code>{" "}
            using <code style={local.inlineCode}>UsagePage</code> from{" "}
            <code style={local.inlineCode}>./component-page</code>: purpose, anatomy,
            variants, states, keyboard, accessibility, do and don&apos;t, and tokens used
            via{" "}
            <code style={local.inlineCode}>
              stylesheetOf(&quot;&lt;Name&gt;.css&quot;)
            </code>
            . Style docs pages with <code style={local.inlineCode}>@vps/ui</code> token
            constants only so they follow the Storybook theme and density toolbar.
          </li>
          <li>
            Create{" "}
            <code style={local.inlineCode}>apps/docs/src/&lt;Name&gt;.stories.tsx</code>{" "}
            under{" "}
            <code style={local.inlineCode}>
              title: &quot;Components/&lt;Name&gt;&quot;
            </code>
            . Include a <code style={local.inlineCode}>Usage</code> story (
            <code style={local.inlineCode}>layout: &quot;fullscreen&quot;</code>), a{" "}
            <code style={local.inlineCode}>Playground</code> story (
            <code style={local.inlineCode}>layout: &quot;padded&quot;</code> with{" "}
            <code style={local.inlineCode}>args</code> and{" "}
            <code style={local.inlineCode}>argTypes</code>), and dedicated stories for
            variants, edge cases, and states (for example{" "}
            <code style={local.inlineCode}>StateMatrix</code> or overflow).
          </li>
          <li>
            The story and browser test runners render every exported story in all four
            combinations of Light/Dark and Comfortable/Compact automatically.
          </li>
        </ol>
      </Section>

      <Section
        id="unit-tests"
        title="6. Unit tests"
        note="Cover behaviour, accessibility attributes, edge cases, and package invariants."
      >
        <ol style={local.list}>
          <li>
            Add component tests under{" "}
            <code style={local.inlineCode}>apps/docs/tests/</code> (for example{" "}
            <code style={local.inlineCode}>callouts.test.tsx</code> for{" "}
            <code style={local.inlineCode}>Banner</code> or{" "}
            <code style={local.inlineCode}>menus.test.tsx</code> for{" "}
            <code style={local.inlineCode}>Tabs</code>). Wrap renders in{" "}
            <code style={local.inlineCode}>Provided</code> from{" "}
            <code style={local.inlineCode}>apps/docs/tests/provided.tsx</code> when the
            component reads <code style={local.inlineCode}>VultoProvider</code>.
          </li>
          <li>
            Add package-level invariant tests under{" "}
            <code style={local.inlineCode}>packages/ui/tests/</code> when changing tokens,
            types, styles, or release packaging.
          </li>
          <li>
            Name tests after the canonical Linear document scenarios or issues they
            verify, and confirm they fail without your change.
          </li>
        </ol>
      </Section>

      <Section
        id="story-plays"
        title="7. Story plays"
        note="Verify keyboard flows and interactions in stories using storybook/test."
      >
        <ol style={local.list}>
          <li>
            Add <code style={local.inlineCode}>play</code> functions in{" "}
            <code style={local.inlineCode}>&lt;Name&gt;.stories.tsx</code> using{" "}
            <code style={local.inlineCode}>expect</code>,{" "}
            <code style={local.inlineCode}>fn</code>,{" "}
            <code style={local.inlineCode}>userEvent</code>, and{" "}
            <code style={local.inlineCode}>within</code> from{" "}
            <code style={local.inlineCode}>storybook/test</code>.{" "}
            <code style={local.inlineCode}>pnpm test:stories</code> executes every play
            and runs axe in jsdom across all four theme and density modes.
          </li>
          <li>
            If a play depends on real browser layout, scroll measurements, or image
            loading that jsdom does not implement, tag the story with{" "}
            <code style={local.inlineCode}>tags: [&quot;ci-skip-jsdom&quot;]</code> and
            document why in <code style={local.inlineCode}>parameters.ciSkipJsdom</code>.
            Those plays run in headless Chromium under{" "}
            <code style={local.inlineCode}>pnpm test:browser</code>. Never use the tag to
            bypass a real failure.
          </li>
        </ol>
        <pre style={local.block}>
          <code>{storyPlayExample}</code>
        </pre>
      </Section>

      <Section
        id="guards"
        title="8. Guards that will fail"
        note="CI and local checks enforce these automatically; fix the cause rather than weakening a guard."
      >
        <table aria-label="Automated guards" style={styles.table}>
          <thead>
            <tr>
              <th scope="col" style={styles.headCell}>
                Guard
              </th>
              <th scope="col" style={styles.headCell}>
                Where it lives
              </th>
              <th scope="col" style={styles.headCell}>
                What fails it
              </th>
            </tr>
          </thead>
          <tbody>
            {guards.map((guard) => (
              <tr key={guard.name}>
                <th scope="row" style={local.tableCell}>
                  {guard.name}
                </th>
                <td style={local.tableCell}>
                  <code style={local.inlineCode}>{guard.where}</code>
                </td>
                <td style={local.tableCell}>{guard.catches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section
        id="commands"
        title="9. Commands to run before review"
        note="Run every repository command via mise exec -- pnpm and stop at the first failing command (ENG-003 §3 step 6). Browser checks run headless only — never open a visible browser window."
      >
        <pre style={local.block}>
          <code>{preReviewCommands}</code>
        </pre>
        <p style={local.subhead}>
          Both the <code style={local.inlineCode}>ci</code> check and the{" "}
          <code style={local.inlineCode}>browser</code> check must be green on the PR head
          before merge.
        </p>
      </Section>

      <Section
        id="changelog"
        title="10. CHANGELOG Unreleased entry"
        note="Document every user-visible addition or change in packages/ui/CHANGELOG.md (ADR-014 §3.7–3.8)."
      >
        <ol style={local.list}>
          <li>
            Add a plain-language bullet under{" "}
            <code style={local.inlineCode}>## Unreleased</code> at the top of{" "}
            <code style={local.inlineCode}>packages/ui/CHANGELOG.md</code> (create the
            heading above the latest version if it is not present yet).
          </li>
          <li>
            Mark any breaking change <strong>BREAKING</strong>; breaking changes require a
            major version bump and a one-line note to the founder.
          </li>
        </ol>
        <pre style={local.block}>
          <code>{changelogExample}</code>
        </pre>
      </Section>
    </main>
  );
}
