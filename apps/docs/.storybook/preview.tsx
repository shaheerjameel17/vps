import { DocsContainer, type DocsContainerProps } from "@storybook/addon-docs/blocks";
import type { Preview } from "@storybook/react-vite";
// The product's one stylesheet, imported once and before the page's own styles, as a
// consumer does it (PLT-87).
import "@vps/ui/styles.css";
import { type PropsWithChildren, useSyncExternalStore } from "react";
import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";
import { DocsProvider } from "../src/DocsProvider";
import { pageLevelRules } from "./a11y";
import { applyAppearance, initialAppearance, readAppearance } from "./appearance";
import "./preview.css";
import { themes } from "./theme";

const root = document.documentElement;
applyAppearance(root, initialAppearance);

// Listening on the channel, not in a story decorator, also covers docs pages.
const channel = addons.getChannel();
const onGlobals = ({ globals }: { globals: Record<string, unknown> }) =>
  applyAppearance(root, readAppearance(globals));
channel.on(SET_GLOBALS, onGlobals);
channel.on(GLOBALS_UPDATED, onGlobals);

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};
const currentTheme = () => readAppearance({ theme: root.dataset.theme }).theme;

function ThemedDocsContainer(props: PropsWithChildren<DocsContainerProps>) {
  const theme = useSyncExternalStore(subscribe, currentTheme);
  return <DocsContainer {...props} theme={themes[theme]} />;
}

const preview: Preview = {
  decorators: [
    (Story) => (
      <DocsProvider>
        <Story />
      </DocsProvider>
    ),
  ],
  initialGlobals: { ...initialAppearance },
  globalTypes: {
    theme: {
      description: "Colour theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        dynamicTitle: true,
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
      },
    },
    density: {
      description: "Density",
      toolbar: {
        title: "Density",
        icon: "component",
        dynamicTitle: true,
        items: [
          { value: "comfortable", title: "Comfortable" },
          { value: "compact", title: "Compact" },
        ],
      },
    },
  },
  parameters: {
    layout: "fullscreen",
    docs: { container: ThemedDocsContainer },
    a11y: { config: { rules: pageLevelRules } },
    options: {
      storySort: {
        order: ["Home", "Guides", "Foundations", "Components", "Patterns"],
      },
    },
  },
};

export default preview;
