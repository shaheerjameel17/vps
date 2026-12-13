# Vulto UI docs

Storybook for `@vps/ui`. The design rules are in Linear ENG-006.

```bash
mise exec -- pnpm docs:dev     # http://localhost:6006
mise exec -- pnpm docs:build   # static site in apps/docs/dist
```

The site uses `@vps/ui` as the product does: the built `dist` and one import of
`@vps/ui/styles.css`. `mise exec -- pnpm docs:dev` builds the package, then rebuilds it as you edit
(`packages/ui/README.md`).

The toolbar sets `data-theme` and `data-density`. The choice is kept in the URL, so it
lasts while you browse and reload.

`styles/manager.css` relies on Storybook's markup: check the sidebar and header after
every Storybook upgrade.

## Story tests

`mise exec -- pnpm test:stories` renders every story in jsdom in all four theme and density
combinations, runs its play function and checks it with axe; `ci` runs it on every pull
request. The runner is in `story-tests/`, and the axe rules that are off are listed once, in
`.storybook/a11y.ts`.

A play function that needs something jsdom does not have (layout, scroll sizes, image
loading) carries the tag `ci-skip-jsdom` and gives the reason in
`parameters.ciSkipJsdom`. The story is still rendered and checked by axe; its play function
runs in the browser tests instead. Do not use the tag to get past a real failure.

## Browser tests

`mise exec -- pnpm test:browser` runs the same stories in a headless Chromium, in all four theme and
density combinations; `ci.yml` runs it on every pull request in the `browser` job. It runs:

- the play functions tagged `ci-skip-jsdom`, and only those;
- axe on every story with colour contrast on. A story without the tag is checked as first
  rendered;
- the toast contract: timeout, pause, focus return and queue order.

The runner is in `browser-tests/`. A contrast violation fails the run unless it is listed in
`browser-tests/contrast.ts`.

Install the browser once, and again after a Playwright upgrade:

```bash
mise exec -- pnpm exec playwright install --only-shell chromium
```

Run everything, or one theme and density (`light-comfortable`, `light-compact`,
`dark-comfortable`, `dark-compact`):

```bash
mise exec -- pnpm test:browser
mise exec -- pnpm test:browser dark-compact
```

## Production and previews

Production deploys to https://vulto-docs.pages.dev are gated by
`.github/workflows/docs-production.yml` (no path filter):

1. It runs on `workflow_run` after the `CI` workflow finishes on `main`, or via manual
   `workflow_dispatch` (which defaults to `dry_run: true`).
2. The `production gate` job runs `scripts/ci/should-deploy.mjs` to verify `CI` succeeded on
   the current tip of `main` and that Cloudflare secrets are available.
3. Only when the gate approves does the `docs production` job build `apps/docs/dist` and
   deploy it to Cloudflare Pages (or print a dry-run summary when `dry_run: true`).

A pull request that changes `apps/docs`, `packages/ui`, `pnpm-lock.yaml` or
`.github/workflows/docs-preview.yml` is built and uploaded to the Cloudflare Pages
project `vulto-docs` on the branch `pr-<number>`. One bot comment on the pull request
carries the link and is updated by later pushes. A preview is not an approval, and the
job is not a required check.
The first link of a new Pages project can fail the TLS handshake for a few minutes while
Cloudflare issues its certificate.

Anyone who has the link can open a preview. `public/_headers` and `public/robots.txt`
ask search engines to stay away.

The workflow reads two GitHub Actions repository secrets, `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` (Settings → Secrets and variables → Actions). Without them, for
example on Dependabot pull requests, the preview is skipped with a notice. Never put
their values anywhere else.
