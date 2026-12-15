import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StoreFileGateway } from '../../../../src/Modules/Backup/Infrastructure/StoreFileGateway'

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-store-test-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('StoreFileGateway', () => {
  it('reads a missing or corrupt store as nothing', () => {
    const stores = new StoreFileGateway((fileName) => join(root, fileName))
    writeFileSync(join(root, 'snippets.json'), 'not json')
    expect(stores.storeOf('vault')).toBeNull()
    expect(stores.storeOf('snippets')).toBeNull()
  })

  it('throws when a store cannot be written', () => {
    const stores = new StoreFileGateway((fileName) => join(root, 'missing', fileName))
    expect(() => {
      stores.replace('vault', {})
    }).toThrow()
  })

  it('writes each store to its own file and reads it back', () => {
    const stores = new StoreFileGateway((fileName) => join(root, fileName))
    stores.replace('vault', { entries: [1] })
    stores.replace('snippets', { entries: [] })
    expect(readFileSync(join(root, 'vault.json'), 'utf8')).toBe('{"entries":[1]}')
    expect(stores.storeOf('vault')).toEqual({ entries: [1] })
    expect(stores.storeOf('snippets')).toEqual({ entries: [] })
  })
})
