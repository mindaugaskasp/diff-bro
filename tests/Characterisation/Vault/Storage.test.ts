import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STORE_NAMES, TRAVELLING_FILES } from './filesSubject'
import { type Storage, newRoot, openStorage, removeRoot } from './storageSubject'

const BAD_REQUEST = { refusal: 'bad-request' }
const TRAVERSING = ['../../evil', '../escaped', '..%2Fevil', 'a/b', 'a\\b', '', '.', '..']
const RESTART_TITLE = 'App will restart to change file location'
const world = { root: '', profile: '' }

const textAt = (path: string): string => readFileSync(path, 'utf8')
const fresh = (): Promise<Storage> => openStorage(world.profile)

beforeEach(() => {
  world.root = newRoot()
  world.profile = join(world.root, 'profile')
})
afterEach(() => {
  removeRoot(world.root)
})

describe('a store name that must not become a path', () => {
  it.each(TRAVERSING)('does not save under %j', async (name) => {
    const storage = await fresh()
    expect(await storage.save(name, 'pwned')).toEqual(BAD_REQUEST)
    expect(readdirSync(world.root)).toEqual(['profile'])
    expect(readdirSync(world.profile)).toEqual([])
  })

  it('does not save under an absolute path', async () => {
    const storage = await fresh()
    const outside = join(world.root, 'absolute')
    expect(await storage.save(outside, 'pwned')).toEqual(BAD_REQUEST)
    expect(existsSync(`${outside}.json`)).toBe(false)
  })

  it('does not save over a data file that is not a store', async () => {
    const storage = await fresh()
    expect(await storage.save('trusted-keys', '[{"sign":"attacker"}]')).toEqual(BAD_REQUEST)
    expect(await storage.save('vault.key', 'plain:AAAA')).toEqual(BAD_REQUEST)
    expect(readdirSync(world.profile)).toEqual([])
  })

  it('does not save under a name that is not text, or contents that are not', async () => {
    const storage = await fresh()
    expect(await storage.save(null, 'x')).toEqual(BAD_REQUEST)
    expect(await storage.save(['vault'], 'x')).toEqual(BAD_REQUEST)
    expect(await storage.save('vault', { entries: [] })).toEqual(BAD_REQUEST)
    expect(await storage.save('vault', undefined)).toEqual(BAD_REQUEST)
    expect(readdirSync(world.profile)).toEqual([])
    expect(storage.script.backupOffers).toBe(0)
  })

  it('does not load from outside the data folder', async () => {
    const storage = await fresh()
    writeFileSync(join(world.root, 'secret.json'), 'top-secret')
    writeFileSync(join(world.root, 'evil.json'), 'top-secret')
    for (const name of [...TRAVERSING, '../secret', '../../evil', join(world.root, 'secret')]) {
      expect(storage.storedText(name)).toBeNull()
    }
  })

  it('does not load a data file that is not a store, or a name that is not text', async () => {
    const storage = await fresh()
    writeFileSync(join(world.profile, 'trusted-keys.json'), '[{"sign":"real"}]')
    expect(storage.storedText('trusted-keys')).toBeNull()
    expect(storage.storedText(undefined)).toBeNull()
    expect(storage.storedText(['vault'])).toBeNull()
  })
})

describe('the named stores', () => {
  it('keep and give back the text of every store, each in its own file', async () => {
    const storage = await fresh()
    for (const name of STORE_NAMES) {
      expect(await storage.save(name, `{"store":"${name}"}`)).toEqual({})
      expect(storage.storedText(name)).toBe(`{"store":"${name}"}`)
      expect(textAt(join(world.profile, `${name}.json`))).toBe(`{"store":"${name}"}`)
    }
    expect(readdirSync(world.profile).toSorted()).toEqual(
      STORE_NAMES.map((name) => `${name}.json`).toSorted()
    )
  })

  it('give null for a store that was never saved', async () => {
    expect((await fresh()).storedText('vault')).toBeNull()
  })

  it('replace a store whole, leaving no half-written file beside it', async () => {
    const storage = await fresh()
    await storage.save('vault', 'a long first version of the store')
    await storage.save('vault', 'short')
    expect(storage.storedText('vault')).toBe('short')
    expect(readdirSync(world.profile)).toEqual(['vault.json'])
  })

  it.skipIf(process.platform === 'win32')('keep a store file private to this user', async () => {
    const storage = await fresh()
    await storage.save('vault', '{}')
    expect(statSync(join(world.profile, 'vault.json')).mode & 0o777).toBe(0o600)
  })

  it('keep text as it is given, whatever it is', async () => {
    const storage = await fresh()
    await storage.save('settings', 'not json — žalia')
    expect(storage.storedText('settings')).toBe('not json — žalia')
    await storage.save('settings', '')
    expect(storage.storedText('settings')).toBe('')
  })

  it('offer a backup when saved items are saved, and for no other store', async () => {
    const storage = await fresh()
    await storage.save('vault', '{}')
    await storage.save('snippets', '{}')
    expect(storage.script.backupOffers).toBe(2)
    for (const name of STORE_NAMES.filter((store) => store !== 'vault' && store !== 'snippets')) {
      await storage.save(name, '{}')
    }
    expect(storage.script.backupOffers).toBe(2)
  })
})

describe('what main itself reads', () => {
  it('reads the settings a window saved', async () => {
    const storage = await fresh()
    await storage.save('settings', JSON.stringify({ fileSizeLimitsMb: { text: 12 } }))
    expect(storage.settings()).toEqual({ fileSizeLimitsMb: { text: 12 } })
  })

  it.each([
    ['never saved', null],
    ['not JSON', 'not json'],
    ['null', 'null'],
    ['empty', ''],
    ['zero', '0'],
    ['false', 'false']
  ])('reads settings that are %s as no settings', async (_what, text) => {
    const storage = await fresh()
    if (text !== null) await storage.save('settings', text)
    expect(storage.settings()).toEqual({})
  })

  it('reads the saved items’ two stores as their text, or null', async () => {
    const storage = await fresh()
    expect(storage.snippetStoreText()).toBeNull()
    expect(storage.vaultStoreText()).toBeNull()
    await storage.save('snippets', '{"entries":[1]}')
    await storage.save('vault', '{"entries":[2]}')
    expect(storage.snippetStoreText()).toBe('{"entries":[1]}')
    expect(storage.vaultStoreText()).toBe('{"entries":[2]}')
  })
})

describe('where the data is', () => {
  it('is the profile folder until it is moved', async () => {
    const storage = await fresh()
    expect(storage.folder()).toBe(world.profile)
    expect(storage.fileAt('vault.key')).toBe(join(world.profile, 'vault.key'))
    expect(await storage.location()).toEqual({ dir: world.profile, isDefault: true })
  })

  it('is the folder the profile recorded, made if it is not there', async () => {
    const elsewhere = join(world.root, 'elsewhere', 'deep')
    mkdirSync(world.profile, { recursive: true })
    writeFileSync(join(world.profile, 'data-location.json'), JSON.stringify({ dir: elsewhere }))
    const storage = await fresh()
    expect(storage.folder()).toBe(elsewhere)
    expect(existsSync(elsewhere)).toBe(true)
    expect(await storage.location()).toEqual({ dir: elsewhere, isDefault: false })
    await storage.save('vault', '{"here":1}')
    expect(textAt(join(elsewhere, 'vault.json'))).toBe('{"here":1}')
    expect(existsSync(join(world.profile, 'vault.json'))).toBe(false)
  })

  it.each([
    ['is not JSON', 'not json'],
    ['records no folder', '{}'],
    ['records an empty folder', '{"dir":""}'],
    ['records a folder that is not text', '{"dir":7}'],
    ['holds null', 'null']
  ])('is the profile folder when the record %s', async (_what, text) => {
    mkdirSync(world.profile, { recursive: true })
    writeFileSync(join(world.profile, 'data-location.json'), text)
    expect((await fresh()).folder()).toBe(world.profile)
  })

  it('opens the folder itself, and says so', async () => {
    const storage = await fresh()
    expect(await storage.reveal()).toEqual({})
    expect(storage.script.handed).toEqual([['open', world.profile]])
  })

  it('selects the file of a store that holds saved items, in the data folder', async () => {
    const storage = await fresh()
    expect(await storage.revealStore('vault')).toEqual({})
    expect(await storage.revealStore('snippets')).toEqual({})
    expect(storage.script.handed).toEqual([
      ['select', join(world.profile, 'vault.json')],
      ['select', join(world.profile, 'snippets.json')]
    ])
  })

  it.each([
    'settings',
    'trusted-keys',
    '../vault',
    '/etc/passwd',
    'vault.json',
    '',
    null,
    ['vault']
  ])('selects nothing for %j', async (name) => {
    const storage = await fresh()
    expect(await storage.revealStore(name)).toEqual({ refusal: 'unknown-store' })
    expect(storage.script.handed).toEqual([])
  })

  it('relaunches, then exits', async () => {
    const storage = await fresh()
    await storage.relaunch()
    expect(storage.script.restarts).toEqual(['relaunch', 'exit 0'])
  })
})

const target = (): string => join(world.root, 'moved')

async function withSavedItems(): Promise<Storage> {
  const storage = await fresh()
  await storage.save('vault', 'vault in use')
  await storage.save('settings', 'settings in use')
  writeFileSync(join(world.profile, 'vault.key'), 'key in use')
  writeFileSync(join(world.profile, 'unrelated.txt'), 'stays')
  return storage
}

describe('moving the data folder', () => {
  it('moves nothing when the picker is closed, and asks nothing', async () => {
    const storage = await withSavedItems()
    expect(await storage.choose()).toEqual({ isCancelled: true })
    expect(storage.script.confirmations).toEqual([])
    expect(existsSync(storage.pointerFile)).toBe(false)
  })

  it('asks before moving, naming the folder, and moves nothing on Cancel', async () => {
    const storage = await withSavedItems()
    Object.assign(storage.script, { picked: target(), isConfirmed: false })
    expect(await storage.choose()).toEqual({ isCancelled: true })
    expect(storage.script.confirmations).toHaveLength(1)
    expect(storage.script.confirmations[0]).toMatchObject({
      type: 'question',
      defaultId: 0,
      cancelId: 1
    })
    expect(String(storage.script.confirmations[0]?.['detail'])).toContain(target())
    expect(storage.script.confirmations[0]).toMatchObject({
      buttons: ['Proceed', 'Cancel'],
      message: RESTART_TITLE
    })
    expect(existsSync(storage.pointerFile)).toBe(false)
    expect(existsSync(target())).toBe(false)
    expect(storage.folder()).toBe(world.profile)
  })

  it('copies every data file there is, records the folder, and uses it at once', async () => {
    const storage = await withSavedItems()
    storage.script.picked = target()
    expect(await storage.choose()).toEqual({ dir: target() })
    expect(readdirSync(target()).toSorted()).toEqual(['settings.json', 'vault.json', 'vault.key'])
    expect(textAt(join(target(), 'vault.key'))).toBe('key in use')
    expect(JSON.parse(textAt(storage.pointerFile))).toEqual({ dir: target() })
    expect(storage.folder()).toBe(target())
    expect(storage.storedText('vault')).toBe('vault in use')
    expect(textAt(join(world.profile, 'vault.json'))).toBe('vault in use')
    expect((await fresh()).folder()).toBe(target())
  })

  it('carries every file that makes up the data, and no other', async () => {
    const storage = await fresh()
    for (const name of TRAVELLING_FILES) writeFileSync(join(world.profile, name), name)
    writeFileSync(join(world.profile, 'lan.json'), 'not carried')
    storage.script.picked = target()
    await storage.choose()
    expect(readdirSync(target()).toSorted()).toEqual([...TRAVELLING_FILES].toSorted())
  })

  it('adopts what a chosen folder already holds, file by file', async () => {
    const storage = await withSavedItems()
    mkdirSync(target())
    writeFileSync(join(target(), 'vault.json'), 'vault from before the reinstall')
    storage.script.picked = target()
    await storage.choose()
    expect(storage.storedText('vault')).toBe('vault from before the reinstall')
    expect(storage.storedText('settings')).toBe('settings in use')
    expect(readdirSync(target()).toSorted()).toEqual(['settings.json', 'vault.json', 'vault.key'])
  })

  it('copies nothing when the folder picked is the one in use', async () => {
    const storage = await withSavedItems()
    storage.script.picked = world.profile
    expect(await storage.choose()).toEqual({ dir: world.profile })
    expect(storage.storedText('vault')).toBe('vault in use')
    expect(readdirSync(world.profile).filter((name) => name.endsWith('.superseded'))).toEqual([])
  })

  it('moves nothing aside on a reset when the data never left the profile folder', async () => {
    const storage = await withSavedItems()
    expect(await storage.reset()).toEqual({ dir: world.profile })
    expect(storage.storedText('vault')).toBe('vault in use')
    expect(readdirSync(world.profile).toSorted()).toEqual([
      'data-location.json',
      'settings.json',
      'unrelated.txt',
      'vault.json',
      'vault.key'
    ])
  })

  it('asks before going back to the profile folder too, and Cancel leaves it', async () => {
    const storage = await withSavedItems()
    storage.script.isConfirmed = false
    expect(await storage.reset()).toEqual({ isCancelled: true })
    expect(storage.script.confirmations).toHaveLength(1)
    expect(String(storage.script.confirmations[0]?.['detail'])).toContain(world.profile)
    expect(existsSync(storage.pointerFile)).toBe(false)
  })

  it('carries the data in use home on a reset, moving the stale copy aside', async () => {
    const storage = await withSavedItems()
    storage.script.picked = target()
    await storage.choose()
    await storage.save('vault', 'vault made while away')
    expect(await storage.reset()).toEqual({ dir: world.profile })
    expect(storage.folder()).toBe(world.profile)
    expect(storage.storedText('vault')).toBe('vault made while away')
    expect(textAt(join(world.profile, 'vault.json.superseded'))).toBe('vault in use')
    expect(textAt(join(world.profile, 'unrelated.txt'))).toBe('stays')
    expect(JSON.parse(textAt(storage.pointerFile))).toEqual({ dir: world.profile })
    expect(await storage.location()).toEqual({ dir: world.profile, isDefault: true })
  })
})
