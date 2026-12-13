# vps

Vulto for Professional Services (VPS) is an operating system for professional-services firms. This repository holds its code and configuration.

Canonical documentation lives in **Linear** (workspace "Vulto"):
- `GOV-001` — Canonical Document Register (start here)
- `ENG-003` — AI Coding-Agent Operating Guide (incl. `AGENTS.md`)
- `ENG-006` — Vulto Design System Foundations
- `ADR-013` — React Aria Components & icon registry
- `ADR-014` — Design-system package distribution & manual releases

## Repository map

| Path | Purpose |
| --- | --- |
| `packages/ui` | `@vps/ui` design-system package (tokens, styles, components, icons) |
| `apps/docs` | Storybook docs site, story tests, and browser tests |
| `packages/config` | Shared ESLint, Prettier, TypeScript, and boundary configs |
| `scripts` | Repository hooks and CI helpers (e.g. `scripts/ci/should-deploy.mjs`) |
| `design-reference` | Frozen reference exports used by fidelity tests |

## Install

With [mise](https://mise.jdx.dev) installed:

```bash
mise install
mise exec -- pnpm install
```

## Commands

All commands run through `mise exec -- pnpm` so the versions in `mise.toml` are used:

```bash
mise exec -- pnpm check          # typecheck, tokens:check, lint, boundaries
mise exec -- pnpm test           # unit tests (vitest)
mise exec -- pnpm test:stories   # Storybook stories + plays + axe in jsdom
mise exec -- pnpm test:browser   # headless Chromium plays + colour contrast
mise exec -- pnpm docs:dev       # build @vps/ui and run Storybook dev server
mise exec -- pnpm docs:build     # build static docs site to apps/docs/dist
mise exec -- pnpm size           # bundle size check against packages/ui/size-limit.json
```

See `AGENTS.md` for contributor rules and `apps/docs/README.md` for docs previews and production deploys.
