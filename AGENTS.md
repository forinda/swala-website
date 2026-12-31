# AGENTS.md

The docs site for swala (https://github.com/forinda/swala), served at https://swala.forinda.org/ by GitHub Pages
(`.github/workflows/pages.yml`: built and deployed on every push to main, by hand, and on swala's `swala-release`
repository dispatch). Same
toolchain and rules as zui's site (https://github.com/forinda/z-ui-website).

- Pages are markdown under `src/pages/`; the guide's groups are in `src/groups.ts`; frontmatter is checked at build
  (`src/schemas.ts`) and by `pnpm test` (`tests/rules.ts`).
- Links between pages are by route from the root (`/guide/keys`), never `.md` files; links into swala's code go to
  `https://github.com/forinda/swala/blob/main/...`.
- In prose, write a placeholder like `<file>` inside backticks: bare angle brackets are read as HTML.
- The guide's pages follow swala's `docs/`, plus what only the site renders: `{since=X.Y.Z}`, `{deprecated=…}` and
  `{removed=…}` badges (a command's or setting's first release, as git's tags say: its name in `docs/commands.md` or
  `assets/config.json`; none for what predates those files), `::: tip|info|warning|danger` callouts, `::: code-group`
  tabs and file titles on code blocks (```` ```json [plugin.json] ````). Copying a change over from `docs/` keeps them;
  a new command or setting gets the badge of the release it ships in.
- Before calling work done: `pnpm test`, `pnpm format:check`, `pnpm check`, `pnpm build`.
- Commits: conventional, with a scope where it helps (`docs:`, `build:`). No AI attribution lines.
