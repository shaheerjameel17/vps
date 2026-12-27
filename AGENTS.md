# AGENTS.md — Vulto for Professional Services (VPS)

This repository contains code. The canonical product and engineering documentation lives in **Linear** (workspace "Vulto"). This file only tells you where to look and which rules you must follow. It is not a specification.

## Before you start
1. Read Linear GOV-002 (Documentation Governance & Agent Access Policy) and ENG-003 (Agent Operating Guide).
2. Read the Linear Issue you were assigned. It lists the canonical documents you must follow as `ID@revision`.
3. Fetch each listed document live from Linear (MCP or API). Use GOV-001 (Canonical Document Register) to find documents by ID.
4. Only documents (or sections) with Status **Accepted** bind you. Draft content is context, not instruction.
5. If the Issue already has work in progress, read its latest **Handoff** comment, the draft PR and `git log` on its branch, then run the tests to confirm the state before continuing (ENG-003 §10).

## Stop and ask — do not improvise — if
- Linear is unreachable, or a listed document is missing, stale, ambiguous, or contradicts another Accepted document or an Accepted ADR.
- The work requires changing module boundaries, domain ownership, an invariant, a security rule, or adding a dependency.
Post the specific question as a comment on the Linear Issue and stop.

## Always
- Stay inside the modules the Issue marks as in bounds. Import other modules only from their `public/` folder.
- Keep every query and command tenant-scoped; call `authz.can` / `authz.scopeFilter`; never remove an org predicate.
- Every command: Zod contract, capability check, idempotency key, audit entry, tests.
- Business dates are dates, instants are UTC, durations are integer minutes, money is integer minor units (Linear DOM-006, DOM-008).
- Name tests after the document scenarios they implement (e.g. `DOM-007-S2`).
- Run every repository command as `mise exec -- pnpm …`, so the versions pinned in `mise.toml` are used (ENG-001).
- Run `mise exec -- pnpm check` and `mise exec -- pnpm test` before requesting review. When you change `packages/ui` or `apps/docs`, also run `mise exec -- pnpm test:stories`, `mise exec -- pnpm docs:build` and `mise exec -- pnpm test:browser`, and run `mise exec -- pnpm size` when changing `packages/ui`. Stop at the first failing command.
- Local services and databases need Docker and no cloud account (ENG-001 §4). `mise exec -- pnpm setup` prepares a checkout (install, services, database, test data) and is safe to run again. `pnpm services:up | services:down` start and stop the shared containers. `pnpm wt:new <issue-id or Linear branch name>` makes a worktree with its own database and ports, and `pnpm wt:rm <issue-id>` removes only what it made.
- Database commands: `pnpm db:new <module> <name> | db:migrate | db:reset | db:seed --tier <S|M>`, `pnpm db:types` (after a migration) and `pnpm db:check`. After changing `packages/contracts`, run `pnpm openapi`. Run `mise exec -- pnpm test:db` (files named `*.db-test.ts`, real PostgreSQL) before requesting review when you change `server/`, `ops/`, `apps/api` or `packages/{contracts,test-kit}`.
- `mise exec -- pnpm dev` builds the web app and serves it with the API in the Worker runtime, on the address in `.env` (`VPS_BASE_URL`); local mail is at port 48025. When you change `apps/web`, `apps/api`, `packages/{api-client,contracts,feature-*}` or `server/`, also run `mise exec -- pnpm test:e2e` (Playwright, headless, its own database and port) and, for the web app, `mise exec -- pnpm size:web` (budgets in `apps/web/size-limit.json`).
- `pnpm perf` measures every query and command against ARC-008 §3 (`--only S`), the cost of the policies (`--only M`) and how smoothly the planner scrolls (`--only planner`, headless). Run it with nothing else busy.
- Staging (PLT-174). `pnpm staging:proof [address]` proves isolation, parallel allocations, timings and job throughput over HTTP; run it against `pnpm dev` when you change locks, policies or jobs. `pnpm staging:database:test` tries the staging database script on a PostgreSQL of its own, without a superuser; run it when a migration needs a new right or extension. `pnpm staging:deploy --dry-run` needs no account. `pnpm staging:database`, `pnpm staging:sample` and `pnpm staging:deploy` change a cloud environment: only when the founder asks for it.
- `pnpm staging:setup` (PLT-2) makes the whole staging environment. Only the founder runs it, in their own terminal. `pnpm staging:measure policies | worker | load` measures what the proof does not (the cost of row-level security, processor time and the timer, the first page load), and `pnpm staging:journey [address]` walks the main path in a headless browser, in light and dark. The other staging commands read what it keeps in `~/.config/vulto/staging.env` by themselves: never open, print, search or copy that file.
- `pnpm auth:export-user <email> <file>` writes one person's sign-in records, for the exit path of ADR-008.
- Browser checks run headless only, through `mise exec -- pnpm test:browser`. Never open a visible browser window, the in-app browser pane or a browser agent.
- Work in `packages/ui` follows Linear ENG-006 (current revision) and ADR-013 (React Aria Components; Lucide only through the icon registry). How the package is released and consumed: ADR-014.
- Design-system requests (ADR-014 §3.10): a consumer such as the prototype never forks or copies a component. A missing or wrong piece becomes a Linear issue titled `"DS request: <what>"` in project `Vulto UI — Design System in Code`, linked to the issue that needs it. Consumers pin exactly one `@vps/ui` version (`"@vps/ui": "npm:@shaheerjameel17/vps-ui@<version>"`) and upgrade by reading the shipped `CHANGELOG.md`.
- Testing guidance: prefer interaction `play` functions over source/markup string checks, and never use `sleep()` as a negative check. `pnpm test:stories` runs jsdom plays and axe in Light/Comfortable (smoke-rendering the other three modes; no real layout or colour contrast) — tag plays that need layout/scroll with `ci-skip-jsdom` and rely on `pnpm test:browser` for layout and contrast.
- API-naming gate: follow ENG-006 §19.7 and §20 for public prop and export names; enforced by `apps/docs/tests/api-conventions.test.tsx`.
- Overlays (ENG-006, ADR-013): anything that opens uses `useCoverableOpenState`; modals register with `ModalLayer` and use the `--z-*` token scale.
- Size policy: `mise exec -- pnpm size` checks per-entry and whole-package gzip budgets in `packages/ui/size-limit.json`. Only raise `budgetGzip` when growth is intentional.
- Lint gate: `mise exec -- pnpm lint` (inside `pnpm check`) runs ESLint (including `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`) and Prettier.
- Releases: follow the manual release checklist in `apps/docs` (**Guides / How to consume**), including a dry run first on `main`, a post-merge dry run after any workflow change (PLT-126), and a manual VoiceOver/NVDA assistive-technology pass on the final docs build.
- Run `git fetch`, `pull` and `checkout` only inside your own worktree, never in the main checkout or another worktree. Stop at the first failing command in any sequence (ENG-003 §9).
- Exception: after a merge, fast-forward the main checkout (`git fetch`, `git merge --ff-only`) only when the prompt asks for it (ENG-003 §9).
- Checkpoint often: after each completed step and at least every ~30 minutes, commit and push to the issue branch and update the Handoff comment on the Linear Issue. If your usage limit is approaching, stop and write the handoff immediately.

## Never
- Contradict an Accepted document or ADR silently. Architectural changes need a Linear document update or a new ADR first.
- Copy specifications into code comments or Markdown files in this repository. Cite the Linear ID instead.
- Post an approval comment on a PR. Approvals are not recorded on PRs (ENG-003 §9).
- Merge unless the founder has pasted `Claude: merge approved for PR <N> at <full SHA>` in this session and that SHA is the PR head (ENG-003 §9).
- Rebase or force-push a pushed branch (ENG-003 §9).
- Push directly to `main`; deploy, except to staging when the founder's prompt asks for it; edit Linear documents; or mark Issues Done, except after a merge when the automation missed them.
- Read, print or commit the Cloudflare secrets used by the docs preview (ADR-012 §2.6).
- Keep progress only in your own memory or in uncommitted local files — the next agent must be able to continue from Linear, the branch and the PR alone.
- Log personal data, rates, secrets or file contents.

## Merging and CI
- Merge with a squash merge locked to the approved head SHA. New commits void the approval. If `main` moves and the PR is no longer clean, merge `main` into the branch with a normal merge commit and return to review (ENG-003 §9).
- `ci` and `browser` are process rules, because the free GitHub plan does not enforce them: no merge unless both the `ci` check and the `browser` check are green on the PR head (ENG-004 §4).
- Dependabot PRs need no Linear Issue or issue ID in the title and keep their own branch names. They still need Claude's merge line and green `ci`. An agent-authored fix on top of one follows the normal rules (ENG-004 §3).
- The automated docs preview is permitted: the `docs-preview.yml` workflow and its bot comment. That comment is not an approval (ADR-012 §2.6).

## When the work is done
Title the PR with the first Linear issue ID; put one `Closes <ID>` line per Issue in the description; keep the agent attribution block from the PR template (Linear ENG-004). One PR may close several Issues only when the prompt names them together: if the work does not fit in one PR, stop and say so.
Then reply with the Completion Report from Linear ENG-003 §9 — documents relied on (ID@revision), documents needing updates, tests and results, risks and deviations, open questions — ending with "Ready for Claude review". Then wait.
