import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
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

  it('keeps a store as <name>.json and gives its text back', async () => {
    await gateway().keep('vault', '{"entries":[]}')
    expect(readFileSync(join(world.folder, 'vault.json'), 'utf8')).toBe('{"entries":[]}')
    expect(gateway().text('vault')).toBe('{"entries":[]}')
  })

  it('replaces a store whole, leaving nothing beside it', async () => {
    await gateway().keep('settings', 'a long first version')
    await gateway().keep('settings', 'short')
    expect(gateway().text('settings')).toBe('short')
    expect(readdirSync(world.folder)).toEqual(['settings.json'])
  })

  it('keeps text outside ASCII and empty text as they are', async () => {
    await gateway().keep('theme', 'žalia 🌿')
    expect(gateway().text('theme')).toBe('žalia 🌿')
    await gateway().keep('theme', '')
    expect(gateway().text('theme')).toBe('')
  })

  it.skipIf(process.platform === 'win32')('keeps a store private to this user', async () => {
    await gateway().keep('vault', '{}')
    expect(statSync(join(world.folder, 'vault.json')).mode & 0o777).toBe(0o600)
  })

  it('leaves the old file whole and says so when a write fails', async () => {
    const files = gateway()
    await files.keep('vault', 'the old store')
    mkdirSync(join(world.folder, 'vault.json.tmp'))
    await expect(files.keep('vault', 'never lands')).rejects.toThrow()
    expect(readFileSync(join(world.folder, 'vault.json'), 'utf8')).toBe('the old store')
    expect(files.text('vault')).toBe('the old store')
  })
})

interface Write {
  readonly path: string
  readonly contents: string
  readonly land: () => void
  readonly fail: (fault: Error) => void
}

function slowDisk(): { writes: Write[]; files: StoreFilesGateway; disk: Map<string, string> } {
  const writes: Write[] = []
  const disk = new Map<string, string>()
  const files = new StoreFilesGateway(
    (name) => name,
    async (path, contents) =>
      new Promise<void>((resolve, reject) => {
        const land = (): void => {
          disk.set(path, contents)
          resolve()
        }
        writes.push({ path, contents, land, fail: reject })
      })
  )
  return { writes, files, disk }
}

const turn = async (): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

const written = (writes: readonly Write[]): string[] =>
  writes.map(({ path, contents }) => `${path}=${contents}`)

describe('saves of one store', () => {
  it('land one at a time, in the order they were asked for', async () => {
    const { writes, files, disk } = slowDisk()
    const first = files.keep('vault', 'one')
    await turn()
    const second = files.keep('vault', 'two')
    await turn()
    expect(written(writes)).toEqual(['vault.json=one'])
    writes[0]?.land()
    await first
    await turn()
    expect(written(writes)).toEqual(['vault.json=one', 'vault.json=two'])
    writes[1]?.land()
    await second
    expect(disk.get('vault.json')).toBe('two')
  })

  it('skip a save that a newer one overtook before it began', async () => {
    const { writes, files } = slowDisk()
    void files.keep('session', 'one')
    await turn()
    const overtaken = files.keep('session', 'two')
    const newest = files.keep('session', 'three')
    writes[0]?.land()
    await turn()
    writes[1]?.land()
    await Promise.all([overtaken, newest])
    expect(written(writes)).toEqual(['session.json=one', 'session.json=three'])
  })

  it('do not wait on another store', async () => {
    const { writes, files } = slowDisk()
    void files.keep('vault', 'slow')
    void files.keep('settings', 'quick')
    await turn()
    expect(written(writes)).toEqual(['vault.json=slow', 'settings.json=quick'])
  })

  it('read back as the newest text asked for, before it has landed', async () => {
    const { writes, files } = slowDisk()
    const landing = files.keep('settings', '{"theme":"nord"}')
    expect(files.text('settings')).toBe('{"theme":"nord"}')
    await turn()
    writes[0]?.land()
    await landing
    expect(files.text('settings')).toBeNull()
  })

  it('report a failed one to whoever asked, and carry on with the next', async () => {
    const { writes, files, disk } = slowDisk()
    const failing = files.keep('vault', 'lost')
    await turn()
    const next = files.keep('vault', 'kept')
    writes[0]?.fail(new Error('disk full'))
    await expect(failing).rejects.toThrow('disk full')
    expect(files.text('vault')).toBe('kept')
    await turn()
    writes[1]?.land()
    await next
    expect(disk.get('vault.json')).toBe('kept')
  })

  it('forget the text of a failed one nothing overtook', async () => {
    const { writes, files } = slowDisk()
    const failing = files.keep('vault', 'lost')
    await turn()
    writes[0]?.fail(new Error('disk full'))
    await expect(failing).rejects.toThrow('disk full')
    expect([files.text('vault'), files.isSettled()]).toEqual([null, true])
  })
})

describe('waiting for every save to land', () => {
  it('is over at once when nothing is being written', async () => {
    const { files } = slowDisk()
    expect(files.isSettled()).toBe(true)
    await expect(files.settle()).resolves.toBeUndefined()
  })

  it('lasts until the queued ones have landed too, a failed one included', async () => {
    const { writes, files } = slowDisk()
    void files.keep('vault', 'one').catch(() => undefined)
    await turn()
    void files.keep('vault', 'two')
    void files.keep('settings', 'three')
    let isOver = false
    const waited = files.settle().then(() => {
      isOver = true
    })
    writes[0]?.fail(new Error('disk full'))
    await turn()
    writes[1]?.land()
    await turn()
    expect([isOver, files.isSettled()]).toEqual([false, false])
    writes[2]?.land()
    await waited
    expect(files.isSettled()).toBe(true)
  })
})
