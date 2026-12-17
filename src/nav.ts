// This site's navigation and theme settings: what @clarusjs/theme-docs shows in the header, sidebar and footer.
import { pagesNav, type ThemeConfig } from '@clarusjs/theme-docs/nav.ts'
import pages from 'virtual:theme-docs/pages'
import { sidebar } from './sidebar.ts'

export const sections = pagesNav(sidebar, pages)

export const theme: ThemeConfig = {
  brand: { text: 'swala', logo: '/logo.svg' },
  sections,
  menuLinks: [
    ...sections.map((s) => ({ label: s.title, href: s.href })),
    { label: 'Releases', href: 'https://github.com/forinda/swala/releases' },
    // The UI framework swala is built on, and its docs.
    { label: 'zui', href: 'https://zui.forinda.org/' },
  ],
  // In the header from 700px wide (the phone drawer has menuLinks).
  links: [
    { label: 'Releases', href: 'https://github.com/forinda/swala/releases' },
    { label: 'zui', href: 'https://zui.forinda.org/' },
  ],
  // "Edit this page" under every docs page.
  editLink: 'https://github.com/forinda/swala-website/edit/main/src/pages/:file',
  search: true,
  viewTransitions: true,
  pages,
  social: [{ label: 'GitHub', href: 'https://github.com/forinda/swala', icon: 'github' }],
  footer: 'swala: a fast code editor in Zig, built from scratch on zui.',
}
