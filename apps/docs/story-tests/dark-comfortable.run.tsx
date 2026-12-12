import { defineStoryTests } from "./define-story-tests";

// Smoke run (render + play, no axe): full axe runs in Light/Comfortable jsdom and on all
// four appearances with contrast in the browser job (PLT-112).
defineStoryTests({ theme: "dark", density: "comfortable" }, () => ({
  hasLayout: false,
  axe: false,
}));
