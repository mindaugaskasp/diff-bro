import { describe, expect, it } from 'vitest'
import { createOpenRoute } from '../../../../../src/Modules/Comparison/Renderer/Opening/createOpenRoute'
import type { OpenRoutePorts } from '../../../../../src/Modules/Comparison/Renderer/Opening/OpenRoutePorts'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

type Store = ReturnType<typeof openComparison>['typed']

interface Opened {
  readonly snippets: string[]
  isFailing: boolean
}

function portsOver(store: Store, opened: Opened, file: ReturnType<typeof fileAt>): OpenRoutePorts {
  return {
    comparison: () => store,
    files: {
      pick: async () => Promise.resolve(file),
      pickPair: async () => Promise.resolve([]),
      read: async () => Promise.resolve(file)
    },
    tabs: {
      canHost: () => true,
      newTab: (): void => undefined,
      markOpenWith: (): void => undefined,
      isOpenWithTab: () => false,
      openedFile: () => null,
      openSnippet: (_draft, name): void => {
        if (opened.isFailing) throw new Error('no tab for it')
        opened.snippets.push(name)
      }
    },
    ask: async () => Promise.resolve('tab'),
    offeredLanguages: [],
    tabsFullMessage: () => ''
  }
}

function routeOver(file = fileAt('notes.txt')): {
  route: ReturnType<typeof createOpenRoute>
  store: Store
  opened: Opened
} {
  const { typed: store } = openComparison()
  const opened: Opened = { snippets: [], isFailing: false }
  return { route: createOpenRoute(portsOver(store, opened, file)), store, opened }
}

describe('a file that cannot be given a tab', () => {
  it('is named in a notice where it came by its path', async () => {
    const { route, store, opened } = routeOver()
    opened.isFailing = true
    await route.openFromCli([String.raw`C:\work\notes.txt`])
    expect(store.notice).toBe('Could not open "notes.txt".')
  })

  it('says nothing where it was picked, and has no path to name', async () => {
    const { route, store, opened } = routeOver()
    opened.isFailing = true
    await route.openFileAsSnippet()
    expect(store.notice).toBeNull()
  })

  it('does not stop the file after it from opening', async () => {
    const { route, opened } = routeOver()
    opened.isFailing = true
    await route.openFromCli(['/a/notes.txt'])
    opened.isFailing = false
    await route.openFromCli(['/a/notes.txt'])
    expect(opened.snippets).toEqual(['notes.txt'])
  })
})

describe('what counts as plain text', () => {
  it('is a file main gave no kind, or an empty one', async () => {
    const { route, opened } = routeOver({ ...fileAt('plain.txt'), kind: '' })
    await route.openFromCli(['/tmp/plain.txt'])
    expect(opened.snippets).toEqual(['plain.txt'])
  })

  it('is not a file of another kind, which the comparison takes', async () => {
    const { route, store, opened } = routeOver({ ...fileAt('big.log'), kind: 'streamed' })
    await route.openFromCli(['/tmp/big.log'])
    expect([opened.snippets, store.left?.name]).toEqual([[], 'big.log'])
  })
})
