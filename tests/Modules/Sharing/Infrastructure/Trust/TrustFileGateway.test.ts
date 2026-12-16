import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrustFileGateway } from '../../../../../src/Modules/Sharing/Infrastructure/Trust/TrustFileGateway'
import { removeFolder, temporaryFolder } from '../temporaryFolder'

const world = { folder: '', path: '' }
const gateway = (): TrustFileGateway => new TrustFileGateway(() => world.path)

beforeEach(() => {
  world.folder = temporaryFolder()
  world.path = join(world.folder, 'trusted-keys.json')
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('TrustFileGateway', () => {
  it('holds no keys before any is kept', async () => {
    expect(await gateway().keys()).toEqual([])
  })

  it.each([['{'], ['{"fingerprint":"fp"}'], ['"keys"']])(
    'holds no keys when the file reads %s',
    async (text) => {
      writeFileSync(world.path, text)
      expect(await gateway().keys()).toEqual([])
    }
  )

  it('reads the entries of a list, leaving out what is no entry', async () => {
    writeFileSync(world.path, '[{"fingerprint":"fp","extra":1},7,null,"x"]')
    expect(await gateway().keys()).toEqual([{ fingerprint: 'fp', extra: 1 }])
  })

  // The trust-store twin of #300: what no longer parses may still be recovered by hand.
  it.each([['{'], ['{"fingerprint":"fp"}'], ['"keys"']])(
    'never writes over a file that reads %s, and says why',
    async (text) => {
      writeFileSync(world.path, text)
      await expect(gateway().keep([{ fingerprint: 'fp' }])).rejects.toMatchObject({
        code: 'trust-store-unreadable'
      })
      expect(readFileSync(world.path, 'utf8')).toBe(text)
    }
  )

  it('writes over an empty file, which holds nothing to lose', async () => {
    writeFileSync(world.path, '  \n')
    await gateway().keep([{ fingerprint: 'fp' }])
    expect(await gateway().keys()).toEqual([{ fingerprint: 'fp' }])
  })

  it('keeps the keys as a list a person can read', async () => {
    const keys = [{ fingerprint: 'fp', label: 'Ana' }]
    await gateway().keep(keys)
    expect(readFileSync(world.path, 'utf8')).toBe(JSON.stringify(keys, null, 2))
    expect(await gateway().keys()).toEqual(keys)
  })

  it('keeps the list readable by its owner alone, and leaves no temporary file behind', async () => {
    await gateway().keep([{ fingerprint: 'fp', label: 'Ana' }])
    expect(readdirSync(world.folder)).toEqual(['trusted-keys.json'])
    if (process.platform !== 'win32') expect(statSync(world.path).mode % 0o1000).toBe(0o600)
  })

  it('reads no keys from a file it cannot open, and never writes over it', async () => {
    mkdirSync(world.path)
    expect(await gateway().keys()).toEqual([])
    await expect(gateway().keep([])).rejects.toMatchObject({ code: 'trust-store-unreadable' })
  })

  it.each([['{'], ['{"fingerprint":"fp"}']])(
    'never writes over a file that reads %s, which may still be recovered',
    async (text) => {
      writeFileSync(world.path, text)
      await expect(gateway().keep([{ fingerprint: 'fp' }])).rejects.toMatchObject({
        code: 'trust-store-unreadable'
      })
      expect(readFileSync(world.path, 'utf8')).toBe(text)
    }
  )
})
