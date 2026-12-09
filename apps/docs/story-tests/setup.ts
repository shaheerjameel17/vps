// The environment every story test runs in. Nothing here is product code.
import { setProjectAnnotations } from "@storybook/react-vite";
import * as a11yAddon from "@storybook/addon-a11y/preview";
import { render } from "@testing-library/react";
import { Channel } from "storybook/internal/channels";
import { addons } from "storybook/preview-api";

// Animations and transitions are instant, so that no play function depends on timing: the
// product CSS and components see a reduced-motion preference, and this style catches the rest.
window.matchMedia = (query: string): MediaQueryList => ({
  matches: /prefers-reduced-motion:\s*reduce/.test(query),
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
});
const instant = document.createElement("style");
instant.textContent = `*, *::before, *::after {
  animation: none !important;
  transition: none !important;
  scroll-behavior: auto !important;
}`;
document.head.append(instant);

// jsdom has no ResizeObserver. With no layout nothing ever resizes, so one that never
// reports is accurate.
window.ResizeObserver = class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// Vitest points `document.defaultView` at its own global, which jsdom does not accept as an
// event's `view`. Components that re-dispatch a key press by copying the event (React Aria's
// Autocomplete does) would throw, so the copy is made without it.
window.KeyboardEvent = new Proxy(window.KeyboardEvent, {
  construct(target, [type, init]: [string, KeyboardEventInit?]) {
    const copy =
      init &&
      new Proxy(init, {
        get: (source, key) => (key === "view" ? null : Reflect.get(source, key, source)),
      });
    return new target(type, copy);
  },
});

// Storybook's preview talks to its manager over a channel. The preview listens on it for
// the toolbar's theme and density, which is how the tests switch them.
addons.setChannel(new Channel({}));

// Imported after the channel exists, because the preview subscribes when it is loaded.
const preview = await import("../.storybook/preview");
const { jsdomRules, pageLevelRules } = await import("../.storybook/a11y");

setProjectAnnotations([
  a11yAddon,
  preview.default,
  {
    parameters: { a11y: { config: { rules: [...pageLevelRules, ...jsdomRules] } } },
    testingLibraryRender: render,
  },
]);
