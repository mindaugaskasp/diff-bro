import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_PLIST_BYTES,
  bundleVersionOf,
  createUpdateCheck,
  bundlePlistPath,
  bundlePlistPathOnWindows,
  readBundleVersion
} from './mainSubject'

const plist = (version: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>com.mindaugas.diffbro</string>
  <key>CFBundleShortVersionString</key>
  <string>${version}</string>
  <key>CFBundleVersion</key>
  <string>999</string>
</dict>
</plist>`

const APP_EXECUTABLE = '/Applications/Diff Bro.app/Contents/MacOS/Diff Bro'
const APP_PLIST = '/Applications/Diff Bro.app/Contents/Info.plist'

describe('bundlePlistPath', () => {
  it('finds Info.plist beside the MacOS folder holding the executable', () => {
    expect(bundlePlistPath(APP_EXECUTABLE)).toBe(APP_PLIST)
  })

  it('still builds a macOS bundle path on a Windows build host', async () => {
    expect(await bundlePlistPathOnWindows(APP_EXECUTABLE)).toBe(APP_PLIST)
  })
})

describe('bundleVersionOf', () => {
  it('reads the short version string, not the build number', () => {
    expect(bundleVersionOf(plist('0.11.0'))).toBe('0.11.0')
  })

  it('accepts a prerelease suffix', () => {
    expect(bundleVersionOf(plist('0.11.0-beta.2'))).toBe('0.11.0-beta.2')
  })

  it.each(['', 'latest', '1.2', '1.2.3; rm -rf', '<b>1.2.3</b>'])('rejects %j', (version) => {
    expect(bundleVersionOf(plist(version))).toBeNull()
  })

  it('returns null when the key is absent', () => {
    expect(bundleVersionOf('<plist><dict></dict></plist>')).toBeNull()
  })

  it('accepts build metadata and leading zeros', () => {
    expect(bundleVersionOf(plist('1.2.3+build.5'))).toBe('1.2.3+build.5')
    expect(bundleVersionOf(plist('01.2.3'))).toBe('01.2.3')
  })

  it.each(['v1.2.3', ' 1.2.3', '1.2.3 ', '1.2.3.4', '1.2.3-'])('rejects %j as well', (version) => {
    expect(bundleVersionOf(plist(version))).toBeNull()
  })

  it('reads the key across any whitespace before its string', () => {
    const xml = '<key>CFBundleShortVersionString</key>\n\t \n<string>3.1.4</string>'
    expect(bundleVersionOf(xml)).toBe('3.1.4')
  })
})

describe('readBundleVersion', () => {
  let dir = ''
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'bundle-'))
  })
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('reads the version from disk', async () => {
    writeFileSync(join(dir, 'Info.plist'), plist('2.0.0'))
    expect(await readBundleVersion(join(dir, 'Info.plist'))).toBe('2.0.0')
  })

  it('returns null while the bundle is missing mid-swap', async () => {
    expect(await readBundleVersion(join(dir, 'Info.plist'))).toBeNull()
  })

  it('refuses a file over the size cap without parsing it', async () => {
    writeFileSync(join(dir, 'Info.plist'), plist('2.0.0') + ' '.repeat(MAX_PLIST_BYTES))
    expect(await readBundleVersion(join(dir, 'Info.plist'))).toBeNull()
  })

  it('reads a file exactly at the cap', async () => {
    const xml = plist('2.0.0')
    writeFileSync(join(dir, 'Info.plist'), xml + ' '.repeat(MAX_PLIST_BYTES - xml.length))
    expect(await readBundleVersion(join(dir, 'Info.plist'))).toBe('2.0.0')
  })

  it('returns null for a folder where the file should be', async () => {
    mkdirSync(join(dir, 'Info.plist'))
    expect(await readBundleVersion(join(dir, 'Info.plist'))).toBeNull()
  })

  it('caps the file at 64 KiB', () => {
    expect(MAX_PLIST_BYTES).toBe(65_536)
  })
})

describe('createUpdateCheck', () => {
  it('stays quiet while the bundle matches the running build', () => {
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => '1.0.0' })
    expect(check()).toBeNull()
  })

  it('reports a new version once, then again only for a newer swap', () => {
    let onDisk = '1.1.0'
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => onDisk })
    expect(check()).toBe('1.1.0')
    expect(check()).toBeNull()
    onDisk = '1.2.0'
    expect(check()).toBe('1.2.0')
  })

  it('says nothing when the bundle is swapped back to the running build', () => {
    let onDisk = '1.1.0'
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => onDisk })
    check()
    onDisk = '1.0.0'
    expect(check()).toBeNull()
    onDisk = '1.1.0'
    expect(check()).toBe('1.1.0')
  })

  it('ignores an unreadable bundle', () => {
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => null })
    expect(check()).toBeNull()
  })

  it('reports any change, an older version included', () => {
    let onDisk = '1.2.0'
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => onDisk })
    expect(check()).toBe('1.2.0')
    onDisk = '0.9.0'
    expect(check()).toBe('0.9.0')
  })

  it('ignores an empty read and remembers what it last reported across one', () => {
    let onDisk: string | null = '1.1.0'
    const check = createUpdateCheck({ running: '1.0.0', diskVersion: () => onDisk })
    expect(check()).toBe('1.1.0')
    onDisk = ''
    expect(check()).toBeNull()
    onDisk = '1.1.0'
    expect(check()).toBeNull()
  })

  it('asks the disk once per check', () => {
    let reads = 0
    const check = createUpdateCheck({
      running: '1.0.0',
      diskVersion: () => {
        reads += 1
        return '1.0.0'
      }
    })
    check()
    check()
    expect(reads).toBe(2)
  })
})
