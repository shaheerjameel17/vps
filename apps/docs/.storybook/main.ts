import type { StorybookConfig } from "@storybook/react-vite";

// Paths in staticDirs are relative to this folder. Fonts are served from this
// site, never from a CDN, and their licence text is published beside them.
const geist = "../node_modules/geist";

const stylesheet = (name: string) => `<link rel="stylesheet" href="./styles/${name}" />`;

const includeA11y = process.env.STORYBOOK_A11Y !== "off";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  addons: [...(includeA11y ? ["@storybook/addon-a11y"] : []), "@storybook/addon-docs"],
  core: {
    disableTelemetry: true,
    disableWhatsNewNotifications: true,
    enableCrashReports: false,
  },
  features: {
    // The theme switch owns the background; a second control would contradict it.
    backgrounds: false,
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false,
  },
  staticDirs: [
    // Copied to the site root: _headers and robots.txt keep previews out of search
    // results (Linear PLT-41).
    { from: "../public", to: "/" },
    {
      from: `${geist}/dist/fonts/geist-sans/Geist-Variable.woff2`,
      to: "/fonts/Geist-Variable.woff2",
    },
    {
      from: `${geist}/dist/fonts/geist-mono/GeistMono-Variable.woff2`,
      to: "/fonts/GeistMono-Variable.woff2",
    },
    { from: `${geist}/LICENSE.txt`, to: "/fonts/OFL.txt" },
    { from: "../styles", to: "/styles" },
    // The manager is not built by Vite, so it links the built stylesheet for its tokens.
    { from: "../node_modules/@vps/ui/dist/styles.css", to: "/styles/ui.css" },
  ],
  managerHead: (head) =>
    `${head}${["ui.css", "fonts.css", "manager.css"].map(stylesheet).join("")}`,
  previewHead: (head) => `${head}${stylesheet("fonts.css")}`,
};

export default config;
