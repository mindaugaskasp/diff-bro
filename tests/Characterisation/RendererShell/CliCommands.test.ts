import { randomBytes } from 'node:crypto'
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { MAX_TABS } from '../../../src/Modules/Tabs/renderer'
import { tabsFullMessage } from '../../../src/Modules/Cli/renderer'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useConfigBackupStore } from '../../../src/App/RendererProcess/Backup/useConfigBackupStore'
import { runCliCommand } from './commandsSubject'
import { type FakeStores, fakeStores } from './fakeStores'

const routes = vi.hoisted(() => {
  const given: unknown[] = []
  return { openFromCli: vi.fn(), given }
})
vi.mock('../../../src/App/RendererProcess/Comparison/openRouteFor', () => ({
  ['openRouteFor']: (stores: unknown): object => {
    routes.given.push(stores)
    return { openFromCli: routes.openFromCli }
  }
}))

const KEY = randomBytes(32)
const fileAt = (path: string): { path: string; name: string; content: string } => {
  const name = path.split('/').pop() ?? ''
  return { path, name, content: `{"of":"${name}"}` }
}

let readFile: Mock<(path: string) => Promise<unknown>>

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  routes.given.length = 0
  vi.clearAllMocks()
  readFile = vi.fn(async (path: string) => Promise.resolve(fileAt(path)))
  Reflect.set(window, 'api', {
    readFile,
    vaultEncrypt: async (plain: string, aad: string): Promise<unknown> =>
      Promise.resolve(sealText(KEY, plain, aad)),
    vaultDecrypt: async (sealed: object, aad: string): Promise<unknown> =>
      Promise.resolve(openText(KEY, sealed, aad))
  })
})

// What the app hands the registry, minus what a launch never reaches.
const cli = async (command: unknown): Promise<unknown> =>
  await runCliCommand(command, {
    diff: useDiffStore(),
    tabs: useTabsStore(),
    settings: useSettingsStore(),
    snippets: useSnippetStore(),
    configBackup: useConfigBackupStore()
  })

const withTabs = (): ReturnType<typeof useTabsStore> => {
  const tabs = useTabsStore()
  tabs.init()
  return tabs
}

describe('a launch that names nothing the registry knows', () => {
  it('does nothing and answers nothing', () => {
    const stores = fakeStores()
    expect(runCliCommand({ name: 'no-such' }, stores)).toBeUndefined()
    expect(runCliCommand(null, stores)).toBeUndefined()
    expect(runCliCommand(undefined, stores)).toBeUndefined()
    expect(runCliCommand({}, stores)).toBeUndefined()
  })
})

describe('compare, on real stores', () => {
  it('loads one file into the left side of the empty tab it starts in', async () => {
    const store = useDiffStore()
    withTabs()
    await cli({ name: 'compare', files: ['/work/a.json'] })
    expect(store.left?.name).toBe('a.json')
    expect(store.right).toBeNull()
  })

  it('loads two files as the two sides', async () => {
    const store = useDiffStore()
    withTabs()
    await cli({ name: 'compare', files: ['/work/a.json', '/work/b.json'] })
    expect([store.left?.name, store.right?.name]).toEqual(['a.json', 'b.json'])
    expect(store.isReady()).toBe(true)
  })

  it('opens a new tab rather than replacing the comparison in the current one', async () => {
    const store = useDiffStore()
    const tabs = withTabs()
    await cli({ name: 'compare', files: ['/work/a.json', '/work/b.json'] })
    expect(tabs.tabs).toHaveLength(1)
    await cli({ name: 'compare', files: ['/work/c.json'] })
    expect(tabs.tabs).toHaveLength(2)
    expect(store.left?.name).toBe('c.json')
  })

  it('refuses, naming the files, when every tab is in use', async () => {
    const store = useDiffStore()
    const tabs = withTabs()
    for (let i = 0; i < MAX_TABS; i++) {
      if (i) tabs.newTab({ paste: false })
      await cli({ name: 'compare', files: [`/work/f${String(i)}.json`] })
    }
    expect(tabs.tabs).toHaveLength(MAX_TABS)
    await cli({ name: 'compare', files: ['/work/x.json', '/work/y.json'] })
    expect(tabs.tabs).toHaveLength(MAX_TABS)
    expect(store.cliBlocked).toContain('x.json and y.json')
    expect(store.cliBlocked).toContain(String(MAX_TABS))
  })

  it('survives a path the reader rejects outright, and says why', async () => {
    readFile.mockImplementation(async () =>
      Promise.reject(new Error("EISDIR: illegal operation on a directory, read '/work/dir'"))
    )
    const store = useDiffStore()
    withTabs()
    await expect(cli({ name: 'compare', files: ['/work/dir'] })).resolves.toBeUndefined()
    expect(store.left).toBeNull()
    expect(store.notice).toBe('Could not open "dir".')
  })

  it('does not load a binary file into a side', async () => {
    readFile.mockImplementation(async (path: string) =>
      Promise.resolve({ error: 'binary', name: path.split('/').pop() })
    )
    const store = useDiffStore()
    withTabs()
    await cli({ name: 'compare', files: ['/work/logo.png'] })
    expect(store.left).toBeNull()
    expect(store.notice).toMatch(/binary/i)
  })

  it('loads neither side whole when the second file is refused', async () => {
    readFile.mockImplementation(async (path: string) =>
      Promise.resolve(
        path.endsWith('b.json')
          ? { error: 'not-permitted' }
          : { path, name: 'a.json', content: '{}' }
      )
    )
    const store = useDiffStore()
    withTabs()
    await cli({ name: 'compare', files: ['/work/a.json', '/work/b.json'] })
    expect(store.left?.name).toBe('a.json')
    expect(store.right).toBeNull()
    expect(store.isReady()).toBe(false)
  })
})

const conflict = (name: string): string[] => [
  `/tmp/diffbro-git-aB3/before/${name}`,
  `/tmp/diffbro-git-aB3/after/${name}`
]
const openConflict = async (name: string): Promise<unknown> =>
  cli({ name: 'compare', files: conflict(name), transient: true })
const openOwn = async (name: string): Promise<unknown> =>
  cli({ name: 'compare', files: [`/work/${name}`] })

const isHeld = (tabs: ReturnType<typeof useTabsStore>, name: string): boolean =>
  tabs.tabs.some((tab) => tab.snapshot.left?.name === name) || useDiffStore().left?.name === name

const fillWith = async (open: (name: string) => Promise<unknown>): Promise<void> => {
  for (let i = 0; i < MAX_TABS; i++) await open(`f${String(i)}.txt`)
}

describe('a git merge with more conflicts than tabs', () => {
  it('names every conflict it could not open, not just the last one', async () => {
    const store = useDiffStore()
    const tabs = withTabs()
    await fillWith(openOwn)
    expect(tabs.canAdd).toBe(false)
    for (const name of ['f7.txt', 'f8.txt', 'f9.txt']) await openConflict(name)
    expect(store.cliBlocked).toContain('f7.txt')
    expect(store.cliBlocked).toContain('f8.txt')
    expect(store.cliBlocked).toContain('f9.txt')
  })

  it('recycles the oldest throwaway git comparison instead of refusing', async () => {
    const store = useDiffStore()
    const tabs = withTabs()
    await fillWith(openConflict)
    expect(tabs.tabs).toHaveLength(MAX_TABS)
    await openConflict('f7.txt')
    expect(store.cliBlocked).toBeNull()
    expect(tabs.tabs).toHaveLength(MAX_TABS)
    expect(store.left?.name).toBe('f7.txt')
    expect(isHeld(tabs, 'f0.txt')).toBe(false)
    expect(isHeld(tabs, 'f4.txt')).toBe(true)
  })

  it('never recycles a tab the reader opened themselves', async () => {
    const store = useDiffStore()
    const tabs = withTabs()
    await fillWith(openOwn)
    await openConflict('f7.txt')
    expect(isHeld(tabs, 'f0.txt')).toBe(true)
    expect(store.cliBlocked).toContain('f7.txt')
  })
})

describe('snippets, on real stores', () => {
  it('create snippet opens an empty editor', async () => {
    withTabs()
    await cli({ name: 'create-snippet' })
    expect(useSnippetStore().editingSnippet).toMatchObject({ id: null, initialContent: '' })
  })

  it('cb save stores the clipboard under a timestamped name and opens it', async () => {
    const snippets = useSnippetStore()
    await cli({ name: 'clipboard-save', text: '{"a":1}' })
    const entry = snippets.entries.at(0)
    expect(entry?.name).toMatch(/^Clipboard - \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
    expect(entry?.language).toBe('json')
    expect(snippets.editingSnippet).toEqual({ id: entry?.id })
  })

  it('cb save says so rather than saving nothing', async () => {
    const store = useDiffStore()
    await cli({ name: 'clipboard-save', text: '   ' })
    expect(useSnippetStore().entries).toHaveLength(0)
    expect(store.notice).toMatch(/clipboard is empty/i)
  })
})

describe('each launch, on stand-ins', () => {
  let stores: FakeStores
  beforeEach(() => {
    stores = fakeStores()
  })
  const fieldOf = (store: string, field: string): unknown => stores[store]?.[field]

  it('create snippet starts an empty editor that guesses its language', () => {
    runCliCommand({ name: 'create-snippet' }, stores)
    expect(fieldOf('snippets', 'startNewSnippetFrom')).toHaveBeenCalledWith('', 'auto')
  })

  it('cb save hands the clipboard text over', () => {
    runCliCommand({ name: 'clipboard-save', text: 'copied' }, stores)
    expect(fieldOf('diff', 'saveClipboardSnippet')).toHaveBeenCalledWith('copied')
  })

  it('new snippet saves the draft it was handed, tag and all', () => {
    const draft = { name: 'From the shell', language: 'sql', content: 'select 1;', tags: ['cli'] }
    runCliCommand({ name: 'new-snippet', draft }, stores)
    expect(fieldOf('snippets', 'create')).toHaveBeenCalledWith(draft)
  })

  it('a merge starts the conflict walk, then the merge view', () => {
    const order: string[] = []
    const command = {
      name: 'merge',
      fileName: 'a.txt',
      content: '<<<<<<< ours\na\n=======\nb\n>>>>>>> theirs\n',
      conflicts: [],
      at: -1
    }
    Reflect.set(stores['conflicts'] ?? {}, 'begin', (given: unknown) => {
      order.push('conflicts')
      expect(given).toBe(command)
    })
    Reflect.set(stores['merge'] ?? {}, 'begin', (given: unknown) => {
      order.push('merge')
      expect(given).toBe(command)
    })
    runCliCommand(command, stores)
    expect(order).toEqual(['conflicts', 'merge'])
  })

  it('open with hands the files to the open route of these stores', () => {
    runCliCommand({ name: 'open-with', files: ['/a.txt'] }, stores)
    expect(routes.openFromCli).toHaveBeenCalledWith(['/a.txt'])
    expect(routes.given).toEqual([
      { diff: stores['diff'], tabs: stores['tabs'], openWith: stores['openWith'] }
    ])
  })

  it('backup asks for the passphrase with the path it was given', () => {
    runCliCommand({ name: 'backup', path: '/tmp/out.diffbrobackup' }, stores)
    expect(fieldOf('configBackup', 'pendingPath')).toBe('/tmp/out.diffbrobackup')
    expect(fieldOf('configBackup', 'open')).toHaveBeenCalledWith('backup')
  })
})

describe('compare, on stand-ins', () => {
  let stores: FakeStores
  beforeEach(() => {
    stores = fakeStores()
  })
  const fieldOf = (store: string, field: string): unknown => stores[store]?.[field]
  const compare = async (command: object): Promise<unknown> =>
    await runCliCommand({ name: 'compare', ...command }, stores)

  it('reads each path into its side, left then right', async () => {
    await compare({ files: ['/w/a.txt', '/w/b.txt'] })
    expect(fieldOf('diff', 'receive')).toHaveBeenNthCalledWith(1, 'left', fileAt('/w/a.txt'))
    expect(fieldOf('diff', 'receive')).toHaveBeenNthCalledWith(2, 'right', fileAt('/w/b.txt'))
    expect(fieldOf('tabs', 'newTab')).not.toHaveBeenCalled()
    expect(fieldOf('tabs', 'markActiveTransient')).toHaveBeenCalledWith(false)
  })

  it('takes a side main already read as it is, without reading it again', async () => {
    const side = { name: 'HEAD:a.txt', content: 'x' }
    await compare({ files: [side, '/w/b.txt'] })
    expect(fieldOf('diff', 'receive')).toHaveBeenNthCalledWith(1, 'left', side)
    expect(readFile).toHaveBeenCalledOnce()
    expect(readFile).toHaveBeenCalledWith('/w/b.txt')
  })

  it('reads an empty path like any other', async () => {
    await compare({ files: ['', '/w/b.txt'] })
    expect(readFile).toHaveBeenNthCalledWith(1, '')
  })

  it('marks the tab throwaway only when the launch says so outright', async () => {
    await compare({ files: [], transient: true })
    expect(fieldOf('tabs', 'markActiveTransient')).toHaveBeenLastCalledWith(true)
    await compare({ files: [], transient: 'yes' })
    expect(fieldOf('tabs', 'markActiveTransient')).toHaveBeenLastCalledWith(false)
  })

  it('opens a tab of its own when either side is showing', async () => {
    Reflect.set(stores['diff'] ?? {}, 'right', { name: 'b' })
    await compare({ files: ['/w/a.txt'], transient: true })
    expect(fieldOf('tabs', 'canHost')).toHaveBeenCalledWith(true)
    expect(fieldOf('tabs', 'newTab')).toHaveBeenCalledWith({ transient: true })
  })

  it('refuses when there is no room, adding to what was refused before', async () => {
    Reflect.set(stores['diff'] ?? {}, 'left', { name: 'a' })
    Reflect.set(stores['diff'] ?? {}, 'blockedFiles', ['/w/old.txt'])
    Reflect.set(
      stores['tabs'] ?? {},
      'canHost',
      vi.fn(() => false)
    )
    await compare({ files: ['/w/x.txt', '/w/y.txt'] })
    const blocked = ['/w/old.txt', '/w/x.txt', '/w/y.txt']
    expect(fieldOf('diff', 'blockedFiles')).toEqual(blocked)
    expect(fieldOf('diff', 'cliBlocked')).toBe(tabsFullMessage(blocked, MAX_TABS))
    expect(fieldOf('tabs', 'newTab')).not.toHaveBeenCalled()
    expect(fieldOf('tabs', 'markActiveTransient')).not.toHaveBeenCalled()
    expect(readFile).not.toHaveBeenCalled()
  })

  it('refuses a launch that named no files with what was refused before', async () => {
    Reflect.set(stores['diff'] ?? {}, 'left', { name: 'a' })
    Reflect.set(stores['diff'] ?? {}, 'blockedFiles', ['/w/old.txt'])
    Reflect.set(
      stores['tabs'] ?? {},
      'canHost',
      vi.fn(() => false)
    )
    await compare({})
    expect(fieldOf('diff', 'blockedFiles')).toEqual(['/w/old.txt'])
  })

  it('reads nothing for a launch that named no files', async () => {
    await compare({})
    expect(readFile).not.toHaveBeenCalled()
    expect(fieldOf('tabs', 'markActiveTransient')).toHaveBeenCalledWith(false)
  })

  it('names a path it could not read by its last part, on either separator', async () => {
    readFile.mockImplementation(async () => Promise.reject(new Error('gone')))
    await compare({ files: ['C:\\work\\b.txt', '/srv/c.txt'] })
    expect(fieldOf('diff', 'showNotice')).toHaveBeenNthCalledWith(1, 'Could not open "b.txt".')
    expect(fieldOf('diff', 'showNotice')).toHaveBeenNthCalledWith(2, 'Could not open "c.txt".')
    expect(fieldOf('diff', 'receive')).not.toHaveBeenCalled()
  })

  it('answers once every file is read', async () => {
    let isRead = false
    readFile.mockImplementation(async () => {
      await Promise.resolve()
      isRead = true
      return fileAt('/w/a.txt')
    })
    await compare({ files: ['/w/a.txt'] })
    expect(isRead).toBe(true)
  })
})
