import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StorageFolderGateway } from '../../../../src/Modules/Vault/Infrastructure/StorageFolderGateway'
import { removeFolder, temporaryFolder } from './temporaryFolder'

const world = { root: '', profile: '' }
const gateway = (): StorageFolderGateway => new StorageFolderGateway(() => world.profile)
const textAt = (path: string): string => readFileSync(path, 'utf8')

beforeEach(() => {
  world.root = temporaryFolder()
  world.profile = join(world.root, 'profile')
  mkdirSync(world.profile)
})
afterEach(() => {
  removeFolder(world.root)
})

describe('StorageFolderGateway', () => {
  it('is the profile until a move is recorded', () => {
    expect(gateway().folder()).toBe(world.profile)
    expect(gateway().fileAt('vault.key')).toBe(join(world.profile, 'vault.key'))
  })

  it('is the folder the profile recorded, made if it is not there', () => {
    const elsewhere = join(world.root, 'elsewhere', 'deep')
    writeFileSync(join(world.profile, 'data-location.json'), JSON.stringify({ dir: elsewhere }))
    expect(gateway().folder()).toBe(elsewhere)
    expect(existsSync(elsewhere)).toBe(true)
  })

  it.each(['not json', '{}', '{"dir":""}', '{"dir":7}', 'null', '[]'])(
    'is the profile when the record is %j',
    (text) => {
      writeFileSync(join(world.profile, 'data-location.json'), text)
      expect(gateway().folder()).toBe(world.profile)
    }
  )

  it('reads the record once: a folder in use is not changed under the app', () => {
    const storage = gateway()
    expect(storage.folder()).toBe(world.profile)
    writeFileSync(join(world.profile, 'data-location.json'), JSON.stringify({ dir: '/other' }))
    expect(storage.folder()).toBe(world.profile)
  })

  it('copies what travels, records the folder and uses it at once', () => {
    writeFileSync(join(world.profile, 'vault.json'), 'vault')
    writeFileSync(join(world.profile, 'vault.key'), 'key')
    writeFileSync(join(world.profile, 'lan.json'), 'not carried')
    const target = join(world.root, 'moved')
    const storage = gateway()
    expect(storage.moveTo(target, false)).toBe(target)
    expect(readdirSync(target).toSorted()).toEqual(['vault.json', 'vault.key'])
    expect(JSON.parse(textAt(join(world.profile, 'data-location.json')))).toEqual({ dir: target })
    expect(storage.folder()).toBe(target)
    expect(textAt(join(world.profile, 'vault.json'))).toBe('vault')
    expect(gateway().folder()).toBe(target)
  })

  it('keeps what a chosen folder already holds', () => {
    writeFileSync(join(world.profile, 'vault.json'), 'in use')
    const target = join(world.root, 'moved')
    mkdirSync(target)
    writeFileSync(join(target, 'vault.json'), 'from before')
    gateway().moveTo(target, false)
    expect(textAt(join(target, 'vault.json'))).toBe('from before')
    expect(readdirSync(target)).toEqual(['vault.json'])
  })

  it('lets what is in use win on a reset, moving the stale copy aside', () => {
    const away = join(world.root, 'away')
    mkdirSync(away)
    writeFileSync(join(away, 'vault.json'), 'made while away')
    writeFileSync(join(world.profile, 'vault.json'), 'stale')
    writeFileSync(join(world.profile, 'data-location.json'), JSON.stringify({ dir: away }))
    const storage = gateway()
    expect(storage.moveTo(world.profile, true)).toBe(world.profile)
    expect(textAt(join(world.profile, 'vault.json'))).toBe('made while away')
    expect(textAt(join(world.profile, 'vault.json.superseded'))).toBe('stale')
    expect(storage.folder()).toBe(world.profile)
  })

  it('copies and moves nothing aside when the folder is the one in use', () => {
    writeFileSync(join(world.profile, 'vault.json'), 'in use')
    gateway().moveTo(world.profile, true)
    expect(readdirSync(world.profile).toSorted()).toEqual(['data-location.json', 'vault.json'])
    expect(textAt(join(world.profile, 'vault.json'))).toBe('in use')
  })
})
