/// <reference types="@clarusjs/theme-docs/pages.d.ts" />

/** swala's releases as this build read them, newest first (vite.config.ts, swala #493). */
declare module 'virtual:swala-releases' {
  const releases: import('./install.ts').Release[]
  export default releases
}
