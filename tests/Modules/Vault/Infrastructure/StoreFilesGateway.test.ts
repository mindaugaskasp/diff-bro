import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StoreFilesGateway } from '../../../../src/Modules/Vault/Infrastructure/StoreFilesGateway'
import { removeFolder, temporaryFolder } from './temporaryFolder'

const world = { folder: '' }
const gateway = (): StoreFilesGateway => new StoreFilesGateway((name) => join(world.folder, name))

beforeEach(() => {
  world.folder = temporaryFolder()
})
afterEach(() => {
  removeFolder(world.folder)
})

describe('StoreFilesGateway', () => {
  it('gives null for a store that was never kept', () => {
    expect(gateway().text('vault')).toBeNull()
  })

  it('keeps a store as <name>.json and gives its text back', () => {
    gateway().keep('vault', '{"entries":[]}')
    expect(readFileSync(join(world.folder, 'vault.json'), 'utf8')).toBe('{"entries":[]}')
    expect(gateway().text('vault')).toBe('{"entries":[]}')
  })

  it('replaces a store whole, leaving nothing beside it', () => {
    gateway().keep('settings', 'a long first version')
    gateway().keep('settings', 'short')
    expect(gateway().text('settings')).toBe('short')
    expect(readdirSync(world.folder)).toEqual(['settings.json'])
  })

  it('keeps text outside ASCII and empty text as they are', () => {
    gateway().keep('theme', 'žalia 🌿')
    expect(gateway().text('theme')).toBe('žalia 🌿')
    gateway().keep('theme', '')
    expect(gateway().text('theme')).toBe('')
  })

  it.skipIf(process.platform === 'win32')('keeps a store private to this user', () => {
    gateway().keep('vault', '{}')
    expect(statSync(join(world.folder, 'vault.json')).mode & 0o777).toBe(0o600)
  })
})
