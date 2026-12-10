// What the two story runs, jsdom (`pnpm test:stories`) and browser (`pnpm test:browser`),
// set up in the same way. Nothing here is product code.
import { setProjectAnnotations } from "@storybook/react-vite";
import * as a11yAddon from "@storybook/addon-a11y/preview";
import { render } from "@testing-library/react";
import { Channel } from "storybook/internal/channels";
import { addons } from "storybook/preview-api";

/**
 * Animations and transitions are instant, so that no play function depends on timing. Each
 * run also gives the page a reduced-motion preference; this style catches the rest.
 */
export function makeAnimationsInstant(): void {
  const instant = document.createElement("style");
  instant.textContent = `*, *::before, *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }`;
  document.head.append(instant);
}

/** Loads the Storybook preview and the a11y addon, with the given axe rules off. */
export async function loadStorybook(
  rulesOff: (typeof import("../.storybook/a11y"))["pageLevelRules"],
): Promise<void> {
  // Storybook's preview talks to its manager over a channel. The preview listens on it for
  // the toolbar's theme and density, which is how the tests switch them.
  addons.setChannel(new Channel({}));

  // Imported after the channel exists, because the preview subscribes when it is loaded.
  const preview = await import("../.storybook/preview");

  setProjectAnnotations([
    a11yAddon,
    preview.default,
    {
      parameters: { a11y: { config: { rules: rulesOff } } },
      testingLibraryRender: render,
    },
  ]);
}
