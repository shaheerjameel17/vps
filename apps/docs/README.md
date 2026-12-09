# Vulto UI docs

Storybook for `@vps/ui`. The design rules are in Linear ENG-006.

```bash
pnpm docs:dev     # http://localhost:6006
pnpm docs:build   # static site in apps/docs/dist
```

The toolbar sets `data-theme` and `data-density`. The choice is kept in the URL, so it
lasts while you browse and reload.

`styles/manager.css` relies on Storybook's markup: check the sidebar and header after
every Storybook upgrade.

## Production and previews

Every push to `main` that changes `apps/docs`, `packages/ui`, `pnpm-lock.yaml` or the two
docs workflows is built and deployed by
`.github/workflows/docs-production.yml` to https://vulto-docs.pages.dev, which always
shows what is on `main`.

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
