// The environment every story test runs in. Nothing here is product code.
import { jsdomRules, pageLevelRules } from "../.storybook/a11y";
import { loadStorybook, makeAnimationsInstant } from "./shared-setup";

// Animations and transitions are instant: the product CSS and components see a
// reduced-motion preference, and the shared style catches the rest.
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
makeAnimationsInstant();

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

await loadStorybook([...pageLevelRules, ...jsdomRules]);
