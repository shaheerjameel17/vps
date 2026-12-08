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
