import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BUNDLE_ID, caskText, manifestVersion } from '../../scripts/lib/homebrewCask.ts'

const cask = caskText({ version: '1.2.3', sha256: 'ab'.repeat(32) })

describe('homebrew cask', () => {
  it('quits the running app before brew swaps the bundle', () => {
    expect(cask).toMatch(new RegExp(`^  uninstall quit: "${BUNDLE_ID}"$`, 'm'))
  })

  it('names the bundle id electron-builder stamps into the app', () => {
    const builder = readFileSync('electron-builder.yml', 'utf8')
    expect(builder).toMatch(new RegExp(`^appId: ${BUNDLE_ID}$`, 'm'))
  })

  it('pins the release it was generated for', () => {
    expect(cask).toContain('version "1.2.3"')
    expect(cask).toContain(`sha256 "${'ab'.repeat(32)}"`)
  })

  it('reads the version package.json names, and refuses a manifest without one', () => {
    expect(manifestVersion({ name: 'diffbro', version: '1.2.3' })).toBe('1.2.3')
    for (const manifest of [null, [], {}, { version: 123 }]) {
      expect(() => manifestVersion(manifest)).toThrow()
    }
  })
})
