// The real build, as deployed at https://swala.forinda.org/ (one build: tests run their files in parallel): the sitemap and
// robots.txt clarusjs writes from its `site` option (vite.config.ts), listing every page of src/pages; and every page
// as markdown beside its HTML (llmstxt.org), llms.txt linking those copies, and pages.json (src/markdown-copies.ts).
// Run with `pnpm test`.
import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frontmatter, mdUnder } from './rules.ts'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const PAGES = join(ROOT, 'src/pages')
const SITE = 'https://swala.forinda.org/'
const CLIENT = join(ROOT, 'dist/client')

before(() => {
  execFileSync(join(ROOT, 'node_modules/.bin/vite'), ['build', '--logLevel', 'error'], {
    cwd: ROOT,
    // A release list whose newest differs from the one the page was written with (swala #493): the build's own.
    env: {
      ...process.env,
      BASE: '/',
      RELEASES_OFFLINE: '1',
      RELEASES_FILE: join(ROOT, 'tests/fixtures/releases.json'),
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
})

/** A page's route: src/pages/guide/install.md → guide/install, index.md → its folder. */
const routeOf = (file: string) =>
  relative(PAGES, file)
    .replace(/\.md$/, '')
    .replace(/(^|\/)index$/, '')

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]!)

test('the build writes a sitemap with every page under the base, and robots.txt pointing at it', () => {
  const client = CLIENT
  const got = locs(readFileSync(join(client, 'sitemap.xml'), 'utf8'))
  for (const loc of got) assert.ok(loc.startsWith(SITE), loc)
  const routes = got.map((loc) => loc.slice(SITE.length).replace(/\/$/, '')).sort()
  assert.deepEqual(routes, mdUnder(PAGES).map(routeOf).sort())
  assert.match(
    readFileSync(join(client, 'robots.txt'), 'utf8'),
    /^Sitemap: https:\/\/swala\.forinda\.org\/sitemap\.xml$/m,
  )
})

const SITE_MD = SITE.replace(/\/$/, '')
/** A page's copy: src/pages/guide/install.md → guide/install.md, a folder's index.md stays index.md. */
const copyOf = (file: string) => relative(PAGES, file)

test('the build writes 404.html at the root for addresses the site has no page for, and lists it nowhere', () => {
  const page = readFileSync(join(CLIENT, '404.html'), 'utf8')
  assert.match(page, /<title>Page not found · [^<]+<\/title>/)
  assert.match(page, /<h1>Page not found<\/h1>/)
  assert.doesNotMatch(readFileSync(join(CLIENT, 'sitemap.xml'), 'utf8'), /404/)
  assert.doesNotMatch(readFileSync(join(CLIENT, 'llms.txt'), 'utf8'), /404/)
})

test('the build writes each page as markdown, pages.json listing them, and llms.txt linking them', () => {
  const files = mdUnder(PAGES)
  for (const file of files) {
    const fm = frontmatter(readFileSync(file, 'utf8'))
    const out = join(CLIENT, copyOf(file))
    assert.ok(existsSync(out), `no ${copyOf(file)}`)
    const md = readFileSync(out, 'utf8')
    assert.ok(md.startsWith(`# ${fm.title}\n\n${fm.description}\n`), `${copyOf(file)} starts: ${md.slice(0, 80)}`)
    assert.ok(
      !md
        .split('\n')
        .slice(0, 6)
        .some((l) => /^(title|group|order): /.test(l)),
      `${copyOf(file)} keeps its frontmatter`,
    )
  }

  // Links made absolute under the base.
  const using = readFileSync(join(CLIENT, 'guide/using.md'), 'utf8')
  assert.match(using, /\]\(https:\/\/swala\.forinda\.org\/guide\/troubleshooting\)/)
  assert.doesNotMatch(using, /\]\(\/(?!\/)/)

  const pages = JSON.parse(readFileSync(join(CLIENT, 'pages.json'), 'utf8')) as {
    path: string
    title: string
    description: string
    group: string | null
    markdown: string
  }[]
  assert.equal(pages.length, files.length)
  for (const file of files) {
    const fm = frontmatter(readFileSync(file, 'utf8'))
    const entry = pages.find((p) => p.markdown === `${SITE_MD}/${copyOf(file)}`)
    assert.ok(entry, `pages.json lacks ${copyOf(file)}`)
    assert.equal(entry.title, fm.title)
    assert.equal(entry.description, fm.description)
    assert.equal(entry.group, fm.group ?? null)
  }
  assert.deepEqual(
    pages.find((p) => p.path === '/guide/install'),
    {
      path: '/guide/install',
      title: 'Installing',
      description: frontmatter(readFileSync(join(PAGES, 'guide/install.md'), 'utf8')).description,
      group: 'Start',
      markdown: `${SITE_MD}/guide/install.md`,
    },
  )

  // llms.txt links the copies, each one written.
  const links = [...readFileSync(join(CLIENT, 'llms.txt'), 'utf8').matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]!)
  assert.ok(links.length > 10)
  for (const link of links) {
    assert.ok(link.startsWith(`${SITE_MD}/`) && link.endsWith('.md'), link)
    assert.ok(existsSync(join(CLIENT, link.slice(SITE_MD.length + 1))), link)
  }
})

test('a copy leaves links inside code alone and makes reference links absolute', async () => {
  const { copyOf } = await import('../src/markdown-copies.ts')
  const page =
    '---\ntitle: "T"\ndescription: "D"\n---\n\n# T\n\nSee [a](/a) and [b][b].\n\n```md\n[c](/c)\n```\n\n[b]: /b\n'
  assert.equal(
    copyOf(page, 'https://x.test/base'),
    '# T\n\nD\n\nSee [a](https://x.test/base/a) and [b][b].\n\n```md\n[c](/c)\n```\n\n[b]: https://x.test/base/b\n',
  )
})

test('the install page is built for the newest release, the picker listing them all; its markdown copy too (swala #493)', () => {
  const releases = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/releases.json'), 'utf8')) as { version: string }[]
  // Not the version the page is written with: only the build puts it in.
  assert.doesNotMatch(
    readFileSync(join(PAGES, 'guide/install.md'), 'utf8'),
    new RegExp(`v=${releases[0]!.version.replaceAll('.', '\\.')}`),
  )
  const html = readFileSync(join(CLIENT, 'guide/install/index.html'), 'utf8')
  const latest = releases[0]!.version
  assert.match(html, new RegExp(`>${latest.replaceAll('.', '\\.')}</span>`))
  const options = [...html.matchAll(/<option[^>]*value="(\d+\.\d+\.\d+)"/g)].map((m) => m[1])
  assert.deepEqual(
    options,
    releases.map((r) => r.version),
  )
  const copy = readFileSync(join(CLIENT, 'guide/install.md'), 'utf8')
  assert.match(copy, new RegExp(`^v=${latest.replaceAll('.', '\\.')}  # the release you want`, 'm'))
})

/** A built page's HTML: its route's index.html, the home page's at the root. */
const htmlOf = (route: string) => readFileSync(join(CLIENT, route, 'index.html'), 'utf8')
/** The JSON-LD blocks in a page's head, parsed (a block that isn't JSON throws). */
const jsonLdOf = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (m) => JSON.parse(m[1]!) as Record<string, any>,
  )

test("every page's JSON-LD parses; each docs page has its breadcrumb trail, in its head and above it", () => {
  for (const file of mdUnder(PAGES)) {
    const route = routeOf(file)
    const html = htmlOf(route)
    const data = jsonLdOf(html)
    for (const d of data) assert.equal(d['@context'], 'https://schema.org', route)
    if (route === '') continue
    const { title } = frontmatter(readFileSync(file, 'utf8')) as { title: string }
    const trail = data.find((d) => d['@type'] === 'BreadcrumbList')
    assert.ok(trail, `${route}: no BreadcrumbList`)
    const items = trail.itemListElement as { position: number; name: string; item: string }[]
    assert.deepEqual(items[0], { '@type': 'ListItem', position: 1, name: 'swala', item: SITE }, route)
    assert.deepEqual(
      items.at(-1),
      { '@type': 'ListItem', position: items.length, name: title, item: SITE + route },
      route,
    )
    assert.equal(new Set(items.map((i) => i.item)).size, items.length, `${route}: a URL twice`)
    assert.match(html, /<nav class="trail" aria-label="Breadcrumb">/, route)
    assert.match(
      html,
      new RegExp(`<span aria-current="page">${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</span>`),
      route,
    )
  }
})

test('the home and install pages say swala is a free developer application for Linux and Windows and where to get it', () => {
  for (const route of ['', 'guide/install']) {
    const app = jsonLdOf(htmlOf(route)).find((d) => d['@type'] === 'SoftwareApplication')
    assert.ok(app, `${route}: no SoftwareApplication`)
    assert.equal(app.applicationCategory, 'DeveloperApplication')
    assert.equal(app.operatingSystem, 'Linux, Windows 10, Windows 11')
    assert.equal(app.downloadUrl, 'https://github.com/forinda/swala/releases/latest')
    assert.equal(app.offers.price, '0')
  }
  assert.match(htmlOf(''), /<title>A fast code editor written in Zig · swala<\/title>/)
  assert.match(readFileSync(join(CLIENT, 'llms.txt'), 'utf8'), /for Linux.*github\.com\/forinda\/swala\/releases/)
})
