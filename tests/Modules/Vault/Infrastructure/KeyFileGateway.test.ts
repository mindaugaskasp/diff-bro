import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { KeyFileGateway } from '../../../../src/Modules/Vault/Infrastructure/KeyFileGateway'
import { removeFolder, temporaryFolder } from './temporaryFolder'

const world = { folder: '', path: '' }

beforeEach(() => {
  world.folder = temporaryFolder()
  world.path = join(world.folder, 'vault.key')
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('KeyFileGateway', () => {
  it('says a file that is not there is absent', async () => {
    expect(await new KeyFileGateway(() => world.path).bytes()).toBe('absent')
  })

  it('says a file that cannot be read is unreadable, not absent', async () => {
    mkdirSync(world.path)
    expect(await new KeyFileGateway(() => world.path).bytes()).toBe('unreadable')
  })

  it('gives back the bytes it kept', async () => {
    const gateway = new KeyFileGateway(() => world.path)
    await gateway.keep(Buffer.from([1, 2, 3, 255]))
    expect(await gateway.bytes()).toEqual(Buffer.from([1, 2, 3, 255]))
    expect(readFileSync(world.path)).toEqual(Buffer.from([1, 2, 3, 255]))
  })

  it('reads an empty file as no bytes', async () => {
    writeFileSync(world.path, '')
    expect(await new KeyFileGateway(() => world.path).bytes()).toHaveLength(0)
  })

  it.skipIf(process.platform === 'win32')('keeps the file private to this user', async () => {
    await new KeyFileGateway(() => world.path).keep(Buffer.from('key'))
    expect(statSync(world.path).mode & 0o777).toBe(0o600)
  })

  it('asks where the file is each time, so a moved folder is followed', async () => {
    const gateway = new KeyFileGateway(() => world.path)
    await gateway.keep(Buffer.from('first'))
    world.path = join(world.folder, 'moved.key')
    expect(await gateway.bytes()).toBe('absent')
  })
})
