// Guides / How to consume (Linear PLT-75). Instructions for installing, authenticating,
// importing, upgrading, and requesting changes to @vps/ui from an external consumer such as
// vps-prototype. Token variables only, so the page follows the toolbar.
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
} satisfies Record<string, CSSProperties>;

const npmrcExample = `@shaheerjameel17:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=\${GITHUB_PACKAGES_TOKEN}`;

const packageJsonExample = `{
  "dependencies": {
    "@vps/ui": "npm:@shaheerjameel17/vps-ui@0.3.0"
  }
}`;

const appEntryExample = `import "@vps/ui/styles.css";
import { Button, VultoProvider } from "@vps/ui";

export function App() {
  return (
    <VultoProvider locale="en-GB">
      <Button variant="primary">Save</Button>
    </VultoProvider>
  );
}`;

const routerExample = `import { VultoProvider } from "@vps/ui";
import { Outlet, useHref, useNavigate } from "react-router";

export function Root() {
  const navigate = useNavigate();
  return (
    <VultoProvider locale="en-GB" navigate={navigate} useHref={useHref}>
      <Outlet />
    </VultoProvider>
  );
}`;

const pageHeightExample = `html,
body,
#root {
  height: 100%;
  margin: 0;
}`;

const localesExample = `// vite.config.ts
import optimizeLocales from "@react-aria/optimize-locales-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [{ ...optimizeLocales.vite({ locales: ["en-GB", "en-US"] }), enforce: "pre" }],
});`;

export function HowToConsumePage() {
  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>How to consume</h1>
        <p style={styles.note}>
          Install pinned releases of the Vulto design system from GitHub Packages as{" "}
          <code style={local.inlineCode}>@vps/ui</code>.
        </p>
      </header>

      <Section
        id="install"
        title="1. Install and authenticate"
        note="GitHub Packages requires a classic personal access token with the read:packages scope; fine-grained tokens do not support GitHub Packages."
      >
        <p style={local.subhead}>
          Project <code style={local.inlineCode}>.npmrc</code> (commit with the token
          placeholder, never a real token):
        </p>
        <pre style={local.block}>
          <code>{npmrcExample}</code>
        </pre>

        <p style={local.subhead}>
          Alias in <code style={local.inlineCode}>package.json</code> (keeps all app
          imports as <code style={local.inlineCode}>@vps/ui</code>):
        </p>
        <pre style={local.block}>
          <code>{packageJsonExample}</code>
        </pre>

        <p style={local.subhead}>Install with your token exported in the shell:</p>
        <pre style={local.block}>
          <code>{`export GITHUB_PACKAGES_TOKEN="<classic-pat-with-read:packages>"\npnpm install`}</code>
        </pre>
      </Section>

      <Section
        id="usage"
        title="2. Import styles, components, and VultoProvider"
        note="Import the single stylesheet once at the app root before your own styles, and wrap the app in VultoProvider."
      >
        <pre style={local.block}>
          <code>{appEntryExample}</code>
        </pre>
      </Section>

      <Section
        id="router"
        title="3. Connect your router"
        note="Give VultoProvider your router's navigate and useHref, inside the router, and every link with an href changes the page without a reload (PLT-145). It also takes the locale, the clock and the holidays that every calendar marks."
      >
        <pre style={local.block}>
          <code>{routerExample}</code>
        </pre>
        <p style={styles.note}>
          The example is React Router; @vps/ui depends on no router. Pass{" "}
          <code style={local.inlineCode}>href</code> to{" "}
          <code style={local.inlineCode}>SidebarItem</code>,{" "}
          <code style={local.inlineCode}>Breadcrumb</code> and{" "}
          <code style={local.inlineCode}>TextLink</code>, not a router component. Without
          these two props a link loads its page as any link does. Links to another site, a
          new tab or a download always stay with the browser.
        </p>
      </Section>

      <Section
        id="page-height"
        title="4. Give the page a height"
        note="AppShell fills its parent, so the host app gives html, body and the root element a height of 100% (ENG-006 §22.3)."
      >
        <pre style={local.block}>
          <code>{pageHeightExample}</code>
        </pre>
        <p style={styles.note}>
          Then the document is as tall as the window: the sheet keeps its four corners in
          view, only its body scrolls, and the sidebar footer stays at the bottom. Without
          it the whole page grows and scrolls.
        </p>
      </Section>

      <Section
        id="size"
        title="5. Keep only the languages you use"
        note="React Aria brings its own short texts in more than 30 languages. An app that has one or two of them can leave the rest out (PLT-113)."
      >
        <pre style={local.block}>
          <code>{localesExample}</code>
        </pre>
        <p style={styles.note}>
          Add <code style={local.inlineCode}>@react-aria/optimize-locales-plugin</code> to
          the app, not to this package. Without the other languages, a form screen is
          about 26 kB smaller (gzip), a list screen 21 kB and a board 24 kB. Always keep
          en-US: React Aria falls back to it.
        </p>
        <p style={styles.note}>
          <code style={local.inlineCode}>pnpm size</code> lists what a form screen, a list
          screen and each heavy component add to an app. Leaving out the calendars other
          than the Gregorian one would save only 3 kB of a DatePicker, and needs a change
          inside React Aria, so it is not offered.
        </p>
      </Section>

      <Section
        id="upgrades"
        title="6. Pinned versions and upgrades"
        note="Always pin an exact x.y.z version (no ^ or ~ ranges) so the prototype never breaks on an upstream release."
      >
        <ol style={local.list}>
          <li>
            Read <code style={local.inlineCode}>node_modules/@vps/ui/CHANGELOG.md</code>{" "}
            for the target release and check for any <strong>BREAKING</strong> notes.
          </li>
          <li>
            Bump the single pinned version in{" "}
            <code style={local.inlineCode}>package.json</code> and run{" "}
            <code style={local.inlineCode}>pnpm install</code> in its own small PR.
          </li>
        </ol>
      </Section>

      <Section id="change-policy" title="7. Change policy">
        <ol style={local.list}>
          <li>
            The prototype never forks or copies a component. A missing or wrong piece
            becomes a Linear issue titled{" "}
            <code style={local.inlineCode}>DS request: …</code> in the design system
            project, linked to the prototype issue that needs it.
          </li>
          <li>
            After the first audit, no breaking change ships without a major version bump
            and a one-line note to the founder.
          </li>
          <li>The prototype upgrades its pinned version in its own small PR.</li>
        </ol>
      </Section>

      <Section
        id="release-checklist"
        title="8. Release checklist"
        note="Manual release steps for @shaheerjameel17/vps-ui (ADR-014, PLT-117, PLT-126)."
      >
        <ol style={local.list}>
          <li>
            Confirm <code style={local.inlineCode}>packages/ui/package.json</code> version
            and <code style={local.inlineCode}>packages/ui/CHANGELOG.md</code> heading
            match the release version.
          </li>
          <li>
            Run a manual VoiceOver (macOS) / NVDA (Windows) assistive-technology pass on
            the final <code style={local.inlineCode}>apps/docs</code> build before
            releasing.
          </li>
          <li>
            Run <code style={local.inlineCode}>.github/workflows/release.yml</code> on{" "}
            <code style={local.inlineCode}>main</code> with{" "}
            <code style={local.inlineCode}>dry_run: true</code> first. If a release or CI
            workflow file changed, always run a post-merge{" "}
            <code style={local.inlineCode}>dry_run: true</code> before the real release
            (PLT-126).
          </li>
          <li>
            After the dry run passes, re-run{" "}
            <code style={local.inlineCode}>release.yml</code> on{" "}
            <code style={local.inlineCode}>main</code> with{" "}
            <code style={local.inlineCode}>dry_run: false</code> to publish the package,
            tag, and GitHub release.
          </li>
        </ol>
      </Section>
    </main>
  );
}
