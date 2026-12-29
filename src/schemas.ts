// Frontmatter rules for every page: markdown({ schema }) in vite.config.ts fails the build when one is broken.
import type { StandardSchema } from '@clarusjs/content'
import { groups, type SectionKey } from './groups.ts'

type Issue = { message: string; path: string[] }
type Data = Record<string, unknown>

const text = (d: Data, key: string, issues: Issue[]) => {
  if (typeof d[key] !== 'string' || !(d[key] as string).trim())
    issues.push({ message: 'Expected a non-empty string', path: [key] })
}

/**
 * `jsonLd`, when there: schema.org data for search engines, an object or a list of them, each with its `@context`
 * (https://schema.org) and a `@type`.
 */
const jsonLd = (d: Data, issues: Issue[]) => {
  if (d.jsonLd === undefined) return
  const items = Array.isArray(d.jsonLd) ? d.jsonLd : [d.jsonLd]
  items.forEach((x, i) => {
    const o = x as Data
    const path = Array.isArray(d.jsonLd) ? ['jsonLd', String(i)] : ['jsonLd']
    if (typeof x !== 'object' || x === null || Array.isArray(x)) issues.push({ message: 'Expected an object', path })
    else if (o['@context'] !== 'https://schema.org')
      issues.push({ message: 'Expected "@context": "https://schema.org"', path })
    else if (typeof o['@type'] !== 'string' || !o['@type']) issues.push({ message: 'Expected a "@type"', path })
  })
}

function schema(rules: (d: Data, issues: Issue[]) => void): StandardSchema<Data> {
  return {
    '~standard': {
      version: 1,
      vendor: 'swala-website',
      validate(value) {
        const d = (value ?? {}) as Data
        const issues: Issue[] = []
        rules(d, issues)
        return issues.length ? { issues } : { value: d }
      },
    },
  }
}

/** A page: a title, a description, one of its section's groups and a whole-number order within it. */
const page = (allowed: readonly string[]) => (d: Data, issues: Issue[]) => {
  text(d, 'title', issues)
  text(d, 'description', issues)
  if (!allowed.includes(d.group as string))
    issues.push({ message: `Expected one of: ${allowed.join(', ')}`, path: ['group'] })
  if (!Number.isInteger(d.order)) issues.push({ message: 'Expected a whole number', path: ['order'] })
  jsonLd(d, issues)
}

/** The home page: a title and a description (it's in no section, so no group or order). */
const home = (d: Data, issues: Issue[]) => {
  text(d, 'title', issues)
  text(d, 'description', issues)
  jsonLd(d, issues)
}

const section = (key: SectionKey) => schema(page(groups[key].map((g) => g.title)))

/** One schema per folder, keyed by the glob vite.config.ts applies it to (the first match wins). */
export const schemas = {
  'guide/**/*.md': section('guide'),
  'how-it-works/**/*.md': section('how-it-works'),
  'index.md': schema(home),
}
