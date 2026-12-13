import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { blankSnapshot } from '../../../../../src/Modules/Tabs/Domain/Tab/blankSnapshot'
import { isBlank } from '../../../../../src/Modules/Tabs/Domain/Tab/isBlank'
import { MAX_TABS } from '../../../../../src/Modules/Tabs/Domain/Capacity/maxTabs'
import type { TabSnapshot } from '../../../../../src/Modules/Tabs/Domain/Tab/TabSnapshot'
import { createTabsStore } from '../../../../../src/Modules/Tabs/Renderer/Store/createTabsStore'
import type { TabsPorts } from '../../../../../src/Modules/Tabs/Renderer/Store/TabsPorts'
import type { TabsStore } from '../../../../../src/Modules/Tabs/Renderer/Store/TabsStore'

const pair = (left: string, right: string): TabSnapshot => ({
  ...blankSnapshot(),
  left: { name: left, path: `/tmp/${left}`, content: 'x' },
  right: { name: right, path: `/tmp/${right}`, content: 'x' }
})

interface Desk {
  readonly live: { snapshot: TabSnapshot; isSaved: boolean }
  readonly disk: { text: string | null }
  readonly said: string[]
  readonly ports: TabsPorts
}

function scriptedDesk(disk: Desk['disk'] = { text: null }): Desk {
  const live: Desk['live'] = { snapshot: blankSnapshot(), isSaved: false }
  const said: string[] = []
  const ports: TabsPorts = {
    document: {
      snapshot: () => live.snapshot,
      restore: (snapshot): void => void Object.assign(live, { snapshot }),
      isSaved: () => live.isSaved,
      markSaved: (isSaved): void => void Object.assign(live, { isSaved }),
      showPasteInputs: (): void => undefined,
      onCleared: (): void => undefined,
      onLoading: (): void => undefined
    },
    notify: (text): void => void said.push(text),
    scrollTop: () => 0,
    renameEntry: (): void => undefined,
    settings: {
      shouldCloseOldest: () => false,
      shouldRestoreSession: () => true,
      setRestoreSession: (): void => undefined
    },
    vault: {
      seal: async (text) => Promise.resolve({ iv: 'iv', data: text }),
      open: async (box) => Promise.resolve({ text: box.data })
    },
    storage: {
      storedText: () => disk.text,
      store: (text): void => void Object.assign(disk, { text })
    }
  }
  return { live, disk, said, ports }
}

const storeOver = (desk: Desk): TabsStore => {
  setActivePinia(createPinia())
  return createTabsStore(desk.ports)()
}

let desk = scriptedDesk()
let store = storeOver(desk)
beforeEach(() => {
  desk = scriptedDesk()
  store = storeOver(desk)
})

const twoBehind = (): string[] => {
  store.open(pair('a.txt', 'a2.txt'), { diffSaved: true })
  store.open(pair('b.txt', 'b2.txt'), { diffSaved: true })
  store.activeId = null
  return store.tabs.map((tab) => tab.id)
}

describe('a store with no tab yet', () => {
  it('gives a comparison opened into it the first tab', () => {
    const id = store.open(pair('a.txt', 'b.txt'))
    expect(store.tabs.map((tab) => tab.id)).toEqual([id])
    expect([store.activeId, store.activeTab?.title]).toEqual([id, 'a.txt ↔ b.txt'])
  })

  it('has nowhere to step to, and nothing to close', () => {
    store.step(1)
    store.closeMany(['no-such-tab'])
    expect([store.activeId, store.tabs]).toEqual([null, []])
  })
})

describe('tabs with none in front', () => {
  it('leave the last one, emptied, where all close', () => {
    const [first, last] = twoBehind()
    store.closeMany([String(first), String(last)])
    expect(store.tabs.map((tab) => tab.id)).toEqual([last])
    expect([store.activeId, isBlank(store.activeTab)]).toEqual([last, true])
  })

  it('still have none in front where one of them closes', () => {
    const [first, last] = twoBehind()
    store.closeMany([String(first)])
    expect(store.tabs.map((tab) => tab.id)).toEqual([last])
    expect(store.activeId).toBeNull()
  })
})

describe('the start surface, asked for over work not yet folded into its tab', () => {
  it('is a tab of its own, and the work keeps the one it was done in', () => {
    store.init()
    Object.assign(desk.live, { snapshot: pair('a.txt', 'b.txt') })
    store.newTab()
    expect(store.tabs.map((tab) => tab.title)).toEqual(['a.txt ↔ b.txt', 'Untitled'])
    expect(isBlank(store.activeTab)).toBe(true)
  })
})

describe('an Untitled tab asked for once every tab is in use', () => {
  it('is refused, and the tab in front is not taken for one', () => {
    store.init()
    for (let index = 0; index < MAX_TABS; index++) {
      store.open(pair(`a${String(index)}.txt`, `b${String(index)}.txt`), { diffSaved: true })
    }
    expect(store.newUntitledTab()).toBeNull()
    expect(store.tabs.some((tab) => tab.untitled === true)).toBe(false)
    expect(desk.said).toHaveLength(1)
  })
})

describe('a snippet opened under no name', () => {
  it('is a tab with an empty title, for the snippet to name', () => {
    store.init()
    store.openSnippet({ id: 's1' })
    expect([store.activeTab?.kind, store.activeTab?.title]).toEqual(['snippet', ''])
  })
})

describe('a session whose tab in front was not worth keeping', () => {
  it('comes back with its first tab in front', async () => {
    store.init()
    store.isSessionRead = true
    store.open(pair('a.txt', 'b.txt'))
    store.newTab()
    await store.saveSession()
    const next = storeOver(scriptedDesk(desk.disk))
    next.init()
    await expect(next.restoreSession()).resolves.toBe(1)
    expect(next.tabs.map((tab) => tab.title)).toEqual(['a.txt ↔ b.txt'])
    expect(next.activeId).toBe(next.tabs[0]?.id)
  })
})
