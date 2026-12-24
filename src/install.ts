// The install page's releases and commands (swala #493): the list of swala's releases read from GitHub's API at
// build (https://docs.github.com/en/rest/releases/releases#list-releases), else the list kept in src/releases.json,
// and the page's x86_64 commands rewritten for another architecture by the picker (src/parts/install-picker.tscl).

/** A release the page offers: its version, its date, and whether it has an AppImage and a `.deb`. */
export type Release = { version: string; date: string; appimage: boolean; deb: boolean }

/** The architectures the releases are built for, as the archives and AppImages name them. */
export type Arch = 'x86_64' | 'aarch64'

/** Where GitHub lists swala's releases (the newest 100; there are fewer). */
export const RELEASES_URL = 'https://api.github.com/repos/forinda/swala/releases?per_page=100'

/** GitHub's answer as releases, newest first; drafts and prereleases left out; null when it isn't a list of them. */
export function parseReleases(answer: unknown): Release[] | null {
  if (!Array.isArray(answer) || answer.length === 0) return null
  const out: Release[] = []
  for (const r of answer) {
    if (typeof r !== 'object' || r === null) return null
    const { tag_name: tag, draft, prerelease, published_at: at, assets } = r as Record<string, unknown>
    if (typeof tag !== 'string' || !Array.isArray(assets)) return null
    if (draft === true || prerelease === true) continue
    const m = /^v(\d+\.\d+\.\d+)$/.exec(tag)
    if (!m || typeof at !== 'string') continue
    const names = assets.map((a) => (typeof a === 'object' && a !== null ? String((a as { name?: unknown }).name) : ''))
    out.push({
      version: m[1]!,
      date: at.slice(0, 10),
      appimage: names.some((n) => n.endsWith('.AppImage')),
      deb: names.some((n) => n.endsWith('.deb')),
    })
  }
  if (out.length === 0) return null
  const key = (v: string) => v.split('.').map(Number)
  return out.sort((a, b) => {
    const [x, y] = [key(a.version), key(b.version)]
    return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!
  })
}

/** The releases from GitHub through `fetch`, or `kept` when it can't be reached, refuses or answers something else. */
export async function releasesFrom(
  fetch: (url: string, init?: RequestInit) => Promise<Response>,
  kept: Release[],
): Promise<Release[]> {
  try {
    const res = await fetch(RELEASES_URL, {
      headers: { accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return kept
    return parseReleases(await res.json()) ?? kept
  } catch {
    return kept
  }
}

/** The page's commands, written for x86_64, for `arch`: `x86_64` as `aarch64` and the `.deb`'s `amd64` as `arm64`. */
export function forArch(text: string, arch: Arch): string {
  return arch === 'x86_64' ? text : text.replaceAll('x86_64', 'aarch64').replaceAll('amd64', 'arm64')
}

/** The install page with `version` in its `v=… # the release you want` line (the build writes in the newest). */
export const withLatest = (md: string, version: string): string =>
  md.replace(/^v=\d+\.\d+\.\d+(?=\s+# the release you want)/m, `v=${version}`)

/**
 * A piece of the page's commands (a highlighted token's text) for the release and architecture picked: the token
 * that is the version the page was written with becomes the one picked; the rest is `forArch`'s.
 */
export function rewrite(text: string, written: string, pick: { version: string; arch: Arch }): string {
  return text === written ? pick.version : forArch(text, pick.arch)
}
