<!-- Title must start with the Linear issue ID, e.g. "PAC-42 Create staffing demand" -->

Closes <ISSUE-ID>            <!-- one line per issue the prompt names; an issue never has two PRs -->

## What and why
<!-- One paragraph. Link the issue; do not restate the specification. -->

## Docs
Docs: <IDs@revision relied on, e.g. DOM-007@r1, DOM-010@r1>
Docs updated: <IDs changed, or "none needed — reason">

## Verification
- [ ] `mise exec -- pnpm check`
- [ ] `mise exec -- pnpm test`
- [ ] `mise exec -- pnpm test:stories` (if `packages/ui` or `apps/docs` changed)
- [ ] `mise exec -- pnpm docs:build` (if `packages/ui` or `apps/docs` changed)
- [ ] `mise exec -- pnpm test:browser` (if `packages/ui` or `apps/docs` changed)
- [ ] `mise exec -- pnpm size` (if `packages/ui` changed)
<!-- Paste results or links to the CI run. -->

## Risks and deviations
<!-- Migrations, security, performance, anything that departs from an Accepted document. -->

<!-- Agent-authored PRs: keep the attribution block below -->
<!-- linear:extension {"version":1,"plugins":[{"plugin":"onBehalfOf","agent":"claude"}]} -->
