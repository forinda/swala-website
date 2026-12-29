// The trail to a docs page (swala › Guide › Start › Installing): shown above the page and given to search engines as
// schema.org's BreadcrumbList (https://developers.google.com/search/docs/appearance/structured-data/breadcrumb).
import { breadcrumbs } from 'clarusjs/seo'
import { sections } from './nav.ts'

/** The site's address: canonical URLs are under it (vite.config.ts's `site`). */
export const origin = 'https://swala.forinda.org'

/** One step: a name, and the page it links to (the group has none; the page itself is last). */
export type Step = { name: string; href?: string }

/** The trail to `path`, titled `title`, in `group`: home, its section, its group, the page. */
export function trail(path: string, title: string, group?: string): Step[] {
  const steps: Step[] = [{ name: 'swala', href: '/' }]
  const section = sections.find((s) => path.startsWith(`/${s.key}/`))
  if (section) steps.push({ name: section.title, href: section.href })
  if (group) steps.push({ name: group })
  steps.push({ name: title })
  return steps
}

/** The trail as JSON-LD: only the steps that are pages (Google needs each one's URL), the page itself last. */
export function trailJsonLd(path: string, title: string, group?: string) {
  const steps = trail(path, title, group).filter((s, i, all) => s.href !== undefined || i === all.length - 1)
  const urls = steps.map((s) => ({ name: s.name, url: origin + (s.href ?? path) }))
  // A section's first page is its link: on that page the section and the page are one URL, listed once (the page).
  return breadcrumbs(urls.filter((s, i) => i === urls.length - 1 || s.url !== urls[urls.length - 1]!.url))
}
