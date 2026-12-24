// The install page's release list and command rewriting (src/install.ts, swala #493). Run with `pnpm test`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forArch, parseReleases, releasesFrom, rewrite, withLatest } from '../src/install.ts'

const asset = (name: string) => ({ name })

test('releases from GitHub: newest first, drafts and prereleases out, what each has', () => {
  const got = parseReleases([
    {
      tag_name: 'v0.1.0',
      draft: false,
      prerelease: false,
      published_at: '2026-01-01T00:00:00Z',
      assets: [asset('swala-v0.1.0-x86_64-linux.tar.gz')],
    },
    { tag_name: 'v0.9.0-rc1', draft: false, prerelease: true, published_at: '2026-12-01T00:00:00Z', assets: [] },
    { tag_name: 'v0.2.0', draft: true, prerelease: false, published_at: null, assets: [] },
    {
      tag_name: 'v0.8.0',
      draft: false,
      prerelease: false,
      published_at: '2026-12-24T16:41:00Z',
      assets: [asset('swala-v0.8.0-x86_64.AppImage'), asset('swala_0.8.0_amd64.deb'), asset('SHA256SUMS')],
    },
  ])
  assert.deepEqual(got, [
    { version: '0.8.0', date: '2026-12-24', appimage: true, deb: true },
    { version: '0.1.0', date: '2026-01-01', appimage: false, deb: false },
  ])
})

test('an answer that is not a list of releases is refused, not half read', () => {
  assert.equal(parseReleases({ message: 'API rate limit exceeded' }), null)
  assert.equal(parseReleases([{ tag_name: 7 }]), null)
  assert.equal(parseReleases([]), null)
})

test('releasesFrom: GitHub when it answers, else the list kept in the repo', async () => {
  const kept = [{ version: '0.1.0', date: '2026-01-01', appimage: false, deb: false }]
  const answer = [
    { tag_name: 'v0.8.0', draft: false, prerelease: false, published_at: '2026-12-24T00:00:00Z', assets: [] },
  ]
  const ok = async () => new Response(JSON.stringify(answer))
  assert.equal((await releasesFrom(ok, kept))[0]!.version, '0.8.0')
  const down = async () => {
    throw new Error('offline')
  }
  assert.deepEqual(await releasesFrom(down, kept), kept)
  const limited = async () => new Response('{"message":"rate limited"}', { status: 403 })
  assert.deepEqual(await releasesFrom(limited, kept), kept)
})

test('forArch: the x86_64 commands for aarch64, and back from the text as written', () => {
  const sh = 'curl -fLO .../swala-v$v-x86_64.AppImage\nsudo apt install ./swala_${v}_amd64.deb'
  assert.equal(
    forArch(sh, 'aarch64'),
    'curl -fLO .../swala-v$v-aarch64.AppImage\nsudo apt install ./swala_${v}_arm64.deb',
  )
  assert.equal(forArch(sh, 'x86_64'), sh)
})

test('withLatest: the page written for the newest release, its `v=` line only', () => {
  const md = 'intro v=0.1.0 in prose\n```sh\nv=0.1.0  # the release you want\ncurl .../v$v/SHA256SUMS\n```\n'
  assert.equal(
    withLatest(md, '0.8.0'),
    'intro v=0.1.0 in prose\n```sh\nv=0.8.0  # the release you want\ncurl .../v$v/SHA256SUMS\n```\n',
  )
})

test('rewrite: a piece of a command for the version and architecture picked', () => {
  assert.equal(rewrite('0.8.0', '0.8.0', { version: '0.3.1', arch: 'x86_64' }), '0.3.1')
  assert.equal(
    rewrite('swala-v$v-x86_64.AppImage', '0.8.0', { version: '0.3.1', arch: 'aarch64' }),
    'swala-v$v-aarch64.AppImage',
  )
  assert.equal(rewrite('v0.8.0 notes', '0.8.0', { version: '0.3.1', arch: 'x86_64' }), 'v0.8.0 notes')
})
