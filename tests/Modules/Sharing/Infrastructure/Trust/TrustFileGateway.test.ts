import { readFileSync, writeFileSync } from 'node:fs'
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

  it('keeps the keys as a list a person can read', async () => {
    const keys = [{ fingerprint: 'fp', label: 'Ana' }]
    await gateway().keep(keys)
    expect(readFileSync(world.path, 'utf8')).toBe(JSON.stringify(keys, null, 2))
    expect(await gateway().keys()).toEqual(keys)
  })
})
