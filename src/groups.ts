// The site's sections and each one's sidebar groups, in order. src/sidebar.ts builds the sidebar from them;
// src/schemas.ts only accepts a section's group titles in the `group` of its pages, so a typo fails the build. A
// section holds the pages under src/pages/<key>/; the home page (src/pages/index.md) is in none of them. A section's
// link is its first page: its first group's page with order 1.
import type { GroupIcon } from '@clarusjs/theme-docs/nav.ts'

type G = readonly { title: string; icon: GroupIcon }[]

export const sections = {
  guide: 'Guide',
  'how-it-works': 'How it works',
} as const

export type SectionKey = keyof typeof sections

export const groups = {
  guide: [
    // Getting it running and using it.
    { title: 'Start', icon: 'rocket' },
    // What's in the editor, page by page.
    { title: 'Using swala', icon: 'layers' },
    // Keys, and the commands they run.
    { title: 'Keys and commands', icon: 'terminal' },
    // Settings, themes and plugins.
    { title: 'Make it yours', icon: 'wrench' },
    // What swala has built.
    { title: 'Status', icon: 'book' },
    // Building swala and making its releases.
    { title: 'Contributing', icon: 'code' },
  ],
  // How the editor works inside, and how fast it is.
  'how-it-works': [{ title: 'Internals', icon: 'layers' }],
} as const satisfies Record<SectionKey, G>
