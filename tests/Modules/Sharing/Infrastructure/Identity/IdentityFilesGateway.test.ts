import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { IdentityFilesGateway } from '../../../../../src/Modules/Sharing/Infrastructure/Identity/IdentityFilesGateway'
import { removeFolder, temporaryFolder } from '../temporaryFolder'

const world = { folder: '' }
const fileAt = (name: string): string => join(world.folder, name)
const gateway = (): IdentityFilesGateway => new IdentityFilesGateway(fileAt)

beforeEach(() => {
  world.folder = temporaryFolder()
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('IdentityFilesGateway', () => {
  it('says halves that are not there are absent', async () => {
    expect(await gateway().privateBytes()).toBe('absent')
    expect(await gateway().publicText()).toBe('absent')
  })

  it('says a half that cannot be read is unreadable, not absent', async () => {
    mkdirSync(fileAt('identity.key'))
    mkdirSync(fileAt('identity.pub'))
    expect(await gateway().privateBytes()).toBe('unreadable')
    expect(await gateway().publicText()).toBe('unreadable')
  })

  it('keeps both halves, the private one readable by its owner alone', async () => {
    await gateway().keep(Buffer.from([1, 2, 255]), '{"sign":"s"}')
    expect(await gateway().privateBytes()).toEqual({ content: Buffer.from([1, 2, 255]) })
    expect(await gateway().publicText()).toEqual({ content: '{"sign":"s"}' })
    expect(readFileSync(fileAt('identity.pub'), 'utf8')).toBe('{"sign":"s"}')
    if (process.platform !== 'win32') {
      expect(statSync(fileAt('identity.key')).mode % 0o1000).toBe(0o600)
      expect(statSync(fileAt('identity.pub')).mode % 0o1000).toBe(0o600)
    }
    expect(readdirSync(world.folder).toSorted()).toEqual(['identity.key', 'identity.pub'])
  })

  it('keeps the retired keys in their own file, and removes it', async () => {
    expect(await gateway().retiredBytes()).toBeNull()
    await gateway().keepRetired(Buffer.from('kept'))
    expect(await gateway().retiredBytes()).toEqual(Buffer.from('kept'))
    expect(readFileSync(fileAt('retired-keys.key'), 'utf8')).toBe('kept')
    if (process.platform !== 'win32') {
      expect(statSync(fileAt('retired-keys.key')).mode % 0o1000).toBe(0o600)
    }
    await gateway().removeRetired()
    expect(await gateway().retiredBytes()).toBeNull()
    await expect(gateway().removeRetired()).resolves.toBeUndefined()
  })
})
