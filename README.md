# swala-website

The docs site for [swala](https://github.com/forinda/swala), a fast code editor written from scratch in Zig on
[zui](https://zui.forinda.org/). Served at **https://swala.forinda.org/** by GitHub Pages
(`.github/workflows/pages.yml`: every push to main, and each swala release).

[![CI](https://github.com/forinda/swala-website/actions/workflows/ci.yml/badge.svg)](https://github.com/forinda/swala-website/actions/workflows/ci.yml)

## Pages

- `src/pages/index.md`: the home page (layout `src/layouts/home.tscl`).
- `src/pages/guide/*.md`: the guide, one page per topic. Frontmatter: `title`, `description`, `group` (one of
  `src/groups.ts`'s) and `order` within the group.

Every page is also published as markdown beside its HTML (`/guide/install.md`), listed in `llms.txt` and `pages.json`
for AI tools (`src/markdown-copies.ts`).

## Running it

Node 24 and pnpm.

| Command | What |
|---|---|
| `pnpm install` | dependencies |
| `pnpm dev` | the site at http://localhost:5173, reloading as you edit |
| `pnpm test` | page rules (frontmatter, groups, order, links) and the real build |
| `pnpm check` | templates, frontmatter and types |
| `pnpm format` | format the source (`pnpm format:check` is what CI runs) |
| `pnpm build` | the static site, into `dist/client` |

Run `pnpm test`, `pnpm format:check`, `pnpm check` and `pnpm build` before opening a pull request; CI runs the same.

## Docs change with the code

A swala pull request that changes what a user sees comes with a pull request here, and the two link each other.

## License

[MIT](LICENSE).
