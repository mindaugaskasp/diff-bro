import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  type RouteStores,
  openRouteFor
} from '../../../../src/App/RendererProcess/Comparison/openRouteFor'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { recordingApi } from '../recordingApi'

type Tabs = RouteStores['tabs']
type Tab = Tabs['tabs'][number]
type OpenChoice = Awaited<ReturnType<RouteStores['openWith']['ask']>>

interface Opened {
  readonly tabs: Tabs
  readonly done: string[]
  readonly asked: unknown[]
}

const textFile = (path: string): object => ({ name: path.slice(1), path, content: 'text' })

beforeEach(() => {
  setActivePinia(createPinia())
  recordingApi({ readFile: async (path: unknown) => Promise.resolve(textFile(String(path))) })
})

function tabsShowing(tabs: readonly Tab[], canHost = true): Opened {
  const done: string[] = []
  const asked: unknown[] = []
  const front = { isMarked: tabs.at(-1)?.openWith === true }
  const held: Tabs = {
    get activeTab(): Tab {
      return { ...tabs.at(-1), openWith: front.isMarked }
    },
    tabs,
    canHost: () => canHost,
    newTab: (): void => {
      front.isMarked = false
      done.push('newTab')
    },
    markActiveOpenWith: (isMarked): void => {
      front.isMarked = isMarked
      done.push(`markOpenWith ${String(isMarked)}`)
    },
    openSnippet: (...[, name]): void => {
      done.push(`openSnippet ${name}`)
    }
  }
  return { tabs: held, done, asked }
}

function routeOver(
  { tabs, asked }: Opened,
  choice: OpenChoice = 'compare'
): ReturnType<typeof openRouteFor> {
  const ask = async (prompt: unknown): Promise<OpenChoice> => {
    asked.push(prompt)
    return Promise.resolve(choice)
  }
  return openRouteFor({ diff: useDiffStore(), tabs, openWith: { ask } })
}

const OPENED_FILE: Tab = {
  kind: 'snippet',
  title: '',
  snippet: { initial: { openedPath: '/old.txt', initialName: 'old.txt' } }
}

describe('openRouteFor, one file opened from outside', () => {
  it('opens it as a snippet tab where no opened file is in a tab', async () => {
    const shown = tabsShowing([{ kind: 'diff' }, { kind: 'snippet', snippet: { initial: null } }])
    await routeOver(shown).openFromCli(['/a.txt'])
    expect([shown.done, shown.asked]).toEqual([['openSnippet a.txt'], []])
  })

  it('compares it with the file opened before, when asked to', async () => {
    const shown = tabsShowing([OPENED_FILE])
    await routeOver(shown).openFromCli(['/a.txt'])
    const comparison = useDiffStore()
    expect(shown.asked).toEqual([{ previous: 'old.txt', next: 'a.txt' }])
    expect([shown.done, comparison.left?.path, comparison.right?.path]).toEqual([
      ['newTab'],
      '/old.txt',
      '/a.txt'
    ])
  })

  it('names the file opened before by its tab title, or by nothing', async () => {
    const titled = tabsShowing([{ ...OPENED_FILE, title: 'Old notes' }])
    await routeOver(titled, 'tab').openFromCli(['/a.txt'])
    const untitled = tabsShowing([
      { kind: 'snippet', snippet: { initial: { openedPath: '/old.txt' } } }
    ])
    await routeOver(untitled, 'tab').openFromCli(['/a.txt'])
    expect([...titled.asked, ...untitled.asked]).toEqual([
      { previous: 'Old notes', next: 'a.txt' },
      { previous: '', next: 'a.txt' }
    ])
  })
})

describe('openRouteFor, files opened together', () => {
  it('fills the comparison in a tab it marks as its own', async () => {
    const shown = tabsShowing([{ kind: 'diff' }])
    await routeOver(shown).openFromCli(['/a.txt', '/b.txt'])
    const comparison = useDiffStore()
    expect([shown.done, comparison.left?.path, comparison.right?.path]).toEqual([
      ['markOpenWith true'],
      '/a.txt',
      '/b.txt'
    ])
  })

  it('carries on in a tab it opened, and takes a new one once that is full', async () => {
    const shown = tabsShowing([{ kind: 'diff', openWith: true }])
    await routeOver(shown).openFromCli(['/a.txt', '/b.txt', '/c.txt'])
    expect(shown.done).toEqual(['newTab', 'markOpenWith true'])
  })

  it('says the tabs are full rather than open a file it has no tab for', async () => {
    const shown = tabsShowing([{ kind: 'diff' }], false)
    useDiffStore().receive('left', { name: 'x.txt', path: '/x.txt', content: 'x' })
    await routeOver(shown).openFromCli(['/a.txt', '/b.txt'])
    expect(useDiffStore().blockedFiles).toEqual(['/a.txt', '/b.txt'])
  })
})

describe('openRouteFor', () => {
  it('keeps one route for one set of tabs', () => {
    const shown = tabsShowing([])
    expect(routeOver(shown)).toBe(routeOver(shown))
  })
})
