import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import clarusjs from 'clarusjs/vite'
import markdown from '@clarusjs/content'
import { themeDocs } from '@clarusjs/theme-docs/vite.js'
import { schemas } from './src/schemas.ts'
import { markdownCopies } from './src/markdown-copies.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { releasesFrom, withLatest, type Release } from './src/install.ts'

// swala's releases, for the install page (swala #493): GitHub's list, else the one kept in src/releases.json, which a
// build that got a newer list from GitHub writes back (commit it). RELEASES_OFFLINE=1 keeps to the file, and
// RELEASES_FILE names another (the tests'); neither writes anything.
const keptFile = new URL('./src/releases.json', import.meta.url)
const kept = JSON.parse(readFileSync(process.env.RELEASES_FILE ?? keptFile, 'utf8')) as Release[]
const releases = process.env.RELEASES_OFFLINE ? kept : await releasesFrom(fetch, kept)
if (!process.env.RELEASES_OFFLINE && !process.env.RELEASES_FILE && JSON.stringify(releases) !== JSON.stringify(kept))
  writeFileSync(keptFile, JSON.stringify(releases, null, 2) + '\n')
const latest = releases[0]!.version
const isInstall = (name: string) => name.replaceAll('\\', '/').endsWith('guide/install.md')

// GitHub Pages serves the site at the root of swala.forinda.org (its custom domain); BASE builds it under a path
// instead (forinda.github.io/swala-website/ without the domain).
const base = process.env.BASE ?? '/'
// Where the site is served; the base adds the path.
const origin = 'https://swala.forinda.org'
// The site's URL with its base, no trailing slash.
const site = new URL(base, origin).href.replace(/\/$/, '')

export default defineConfig({
  base,
  plugins: [
    // The releases as the picker's module (src/parts/install-picker.tscl): the list this build read.
    {
      name: 'swala-website:releases',
      resolveId: (id: string) => (id === 'virtual:swala-releases' ? '\0virtual:swala-releases' : undefined),
      load: (id: string) =>
        id === '\0virtual:swala-releases' ? `export default ${JSON.stringify(releases)}` : undefined,
    },
    // The install page's commands for the newest release, before the Markdown is read.
    {
      name: 'swala-website:latest-release',
      enforce: 'pre',
      transform: (code: string, id: string) => (isInstall(id) ? withLatest(code, latest) : undefined),
    },
    // The sidebar from src/pages (frontmatter `group` + `order`), search, and llms.txt for AI tools.
    themeDocs({
      // The footer names the project and the site's licenses (README.md, License).
      components: { footer: '/src/parts/footer.tscl' },
      llms: {
        title: 'swala',
        summary:
          'swala: a fast, free (MIT) code editor for Linux (x86_64 and aarch64, glibc 2.31+), written from scratch in Zig on zui (its own window system code, renderer, font engine and regex engine), built for agents and collaboration. Install it from https://github.com/forinda/swala/releases (an AppImage, a .deb or a tar.gz archive; see Installing below). Language support comes from plugins (swala --plugin install <id>).',
        site,
      },
    }),
    clarusjs({
      // Moving between pages swaps the page instead of reloading it.
      fragments: true,
      // The site's address (under the base): canonical URLs and social cards on every page, and at build sitemap.xml
      // (dated from git) and robots.txt pointing at it. `image` is every page's preview where a link is shared
      // (og:image, and X's large card): swala on its own repository, public/og.png, 2400×1260 (twice
      // the card size, sharp on dense screens).
      site: { url: origin, name: 'swala', image: '/og.png' },
      // Links off the site (zui's site, GitHub, specs) aren't checked.
      links: { outside: 'off' },
      head: {
        titleTemplate: '%s · swala',
        tags: [
          // swala's mark, from the swala repo's assets/logo.svg.
          ['link', { rel: 'icon', href: '/logo.svg', type: 'image/svg+xml' }],
          ['meta', { name: 'theme-color', content: '#fda51d' }],
          // GitHub Pages sends no Referrer-Policy header (Netlify's _headers did).
          ['meta', { name: 'referrer', content: 'strict-origin-when-cross-origin' }],
          // Google tag (gtag.js): Google Analytics, this site's own stream (swala.forinda.org).
          ['script', { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-9P6DBQCX0Y' }],
          [
            'script',
            {},
            "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());\ngtag('config', 'G-9P6DBQCX0Y');",
          ],
        ],
      },
      // Markdown pages (src/pages/**/*.md), in the docs layout.
      sources: [
        markdown({
          layout: '/src/layouts/docs.tscl',
          // ::: tip / ::: warning blocks and > [!NOTE] alerts.
          container: { tag: 'callout', from: '@clarusjs/theme-docs/callout.tscl' },
          // A copy button on every code block.
          copy: { tag: 'copy', from: '@clarusjs/theme-docs/copy.tscl' },
          // ::: code-group blocks: several files (or versions) as tabs.
          codeGroups: { tag: 'codeTabs', from: '@clarusjs/theme-docs/code-tabs.tscl' },
          // Every page's frontmatter is checked (src/schemas.ts).
          schema: schemas,
        }),
      ],
    }),
    // Each page as markdown beside its HTML, llms.txt linking those, and pages.json (after the theme's llms.txt).
    markdownCopies(fileURLToPath(new URL('./src/pages', import.meta.url)), site, (name, text) =>
      isInstall(name) ? withLatest(text, latest) : text,
    ),
  ],
})
