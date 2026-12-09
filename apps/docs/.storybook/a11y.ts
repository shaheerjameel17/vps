// The axe rules that are off, shared by the Storybook a11y addon (preview.tsx) and the
// story tests in CI (story-tests/), so the two cannot drift apart (Linear PLT-68).

/** Rules about a whole page. A story is one component, not a page. */
export const pageLevelRules = [
  { id: "bypass", enabled: false },
  { id: "landmark-one-main", enabled: false },
  { id: "page-has-heading-one", enabled: false },
];

/**
 * Also off in the story tests only: jsdom has no layout or painting, so axe cannot measure
 * contrast there. The token contrast tests cover it (tests/component-contrast.test.ts).
 */
export const jsdomRules = [{ id: "color-contrast", enabled: false }];
