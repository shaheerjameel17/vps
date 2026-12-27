// Layout breakpoints (ENG-006 §7, PLT-94).
// Named together as documented numeric constants so the three container inline-size
// thresholds live in one shared module rather than being derived from overlay sizes.

/** AppShell inline-size threshold (px) below which the docked sidebar collapses into an overlay drawer. */
export const appShellCollapseWidth = 800;

/** The widest AppShell (px) that shows its mobile bar (§23.1). */
export const mobileBarMaxWidth = 640;

/** ObjectPage inline-size threshold (px) below which the properties panel stacks beneath the reading column. */
export const objectPageStackWidth = 720;

/** ViewToolbar inline-size threshold (px) below which secondary toggles collapse into the overflow menu. */
export const viewToolbarCollapseWidth = 400;

/** The widest MultiSelect field (px) that puts its chips and its text on separate lines. */
export const multiSelectNarrowWidth = 280;
