# @vps/ui

The Vulto Design System in code. The design rules are in Linear ENG-006.

## Use it

Import the stylesheet once, at the root of the app, before your own styles. Components
import no CSS themselves.

```ts
import "@vps/ui/styles.css";
import { Button, VultoProvider } from "@vps/ui";
```

The stylesheet holds the tokens and every component's rules, in a fixed order. The theme
and density are chosen with `data-theme="light" | "dark"` and
`data-density="comfortable" | "compact"` on the root element. The fonts (Geist and Geist
Mono) are the app's to load. The app provides React 19.

The package is ESM with type declarations. It expects a bundler (Vite, or anything that
resolves with TypeScript's `moduleResolution: "bundler"`).

## Work on it

Everything outside this package reads `dist`, not the sources.

```bash
mise exec -- pnpm --filter @vps/ui build   # dist: modules, declarations, styles.css
mise exec -- pnpm docs:dev                 # builds, then rebuilds on change beside Storybook
mise exec -- pnpm size                     # what a consumer downloads
```

`pnpm check`, `test`, `test:stories`, `test:browser` and `docs:build` build the package
first. Running `vitest` or `storybook` directly uses whatever `dist` already holds.

A new component stylesheet is added to `src/styles.css`.
