import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ShimGateway } from '../../../../src/Modules/Cli/Infrastructure/ShimGateway'

let home = ''

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'diffbro-shim-test-'))
})

afterEach(() => {
  rmSync(home, { force: true, recursive: true })
})

const gateway = (exePath?: string): ShimGateway =>
  new ShimGateway(() => ({ home, platform: 'linux', exePath }))

describe('ShimGateway', () => {
  it('asks where it is each time, so a moved app is seen', () => {
    let exePath = '/first/Diff Bro'
    const shim = new ShimGateway(() => ({ home, platform: 'linux', exePath }))
    shim.install()
    exePath = '/second/Diff Bro'
    expect(shim.status().isStale).toBe(true)
    shim.install()
    expect(shim.status().isStale).toBe(false)
  })

  it('names a file it did not write as foreign, and leaves it', () => {
    const target = gateway().status().target
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, 'mine')
    expect(gateway('/x').install()).toEqual({ ok: false, error: 'foreign-file' })
    expect(gateway('/x').remove()).toEqual({ ok: false, error: 'foreign-file' })
    expect(readFileSync(target, 'utf8')).toBe('mine')
  })

  it('answers a failed removal as a code', () => {
    const target = gateway().status().target
    mkdirSync(join(target, 'a-directory-in-the-way'), { recursive: true })
    expect(gateway().status().isInstalled).toBe(false)
    expect(gateway().remove()).toEqual({ ok: false, error: 'foreign-file' })
  })

  it('answers a removal the file system refuses as a code', () => {
    const unusable = new ShimGateway(() => ({ home: `${home}\0`, platform: 'linux' }))
    expect(unusable.remove()).toEqual({ ok: false, error: 'write-failed' })
  })

  it('installs with nothing known about the app as an empty launcher, never a crash', () => {
    expect(gateway().install().ok).toBe(true)
    expect(gateway().status()).toMatchObject({ isInstalled: true, isStale: false })
  })
})
