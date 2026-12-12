// The one file that knows where the ways into a comparison live: pasting
// from the clipboard with its two prompts, the prompt that asks whether a
// file opened beside another is compared with it, and the route of files
// opened from outside. The suite beside it is frozen through the
// conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { useDiffStore } from '../../../src/App/Renderer/useDiffStore'
import type { ComparisonStore } from '../../../src/Modules/Comparison/Renderer/ComparisonStore'
import { useOpenWithStore } from '../../../src/renderer/src/features/openWith/openWithStore.js'
import { usePasteToCompareStore } from '../../../src/renderer/src/features/pasteToCompare/pasteToCompareStore.js'
import * as flow from '../../../src/renderer/src/utils/openWithFlow.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export type { ComparisonStore }

// A file as main serves it, or what it says in place of one.
export interface Served {
  readonly path?: string | null
  readonly name: string
  readonly content?: unknown
  readonly kind?: string
  readonly error?: string
}

// ── pasting from the clipboard ───────────────────────────────────────────────

export interface PasteStore {
  // Which prompt is up: before the clipboard is read, or before a full
  // side is replaced.
  prompt: 'enter' | 'overwrite' | null
  pendingText: string
  request(): Promise<void>
  confirmEnter(): Promise<void>
  confirmOverwrite(): void
  cancel(): void
}

export interface Clipboard {
  text: string | null
  files: (Served | null)[]
  // How many times its text was read.
  reads: number
}

export function openPaste(given: Partial<Clipboard> = {}): {
  paste: PasteStore
  store: ComparisonStore
  clipboard: Clipboard
} {
  setActivePinia(createPinia())
  localStorage.clear()
  const clipboard: Clipboard = { text: '', files: [], reads: 0, ...given }
  Reflect.set(window, 'api', {
    readText: async (): Promise<string | null> => {
      clipboard.reads += 1
      return Promise.resolve(clipboard.text)
    },
    readClipboardFiles: async (): Promise<(Served | null)[]> => Promise.resolve(clipboard.files)
  })
  return {
    paste: usePasteToCompareStore(),
    store: useDiffStore(),
    clipboard
  }
}

// ── the prompt between two opened files ──────────────────────────────────────

export interface OpenPrompt {
  prompt: { previous: string; next: string } | null
  ask(prompt: { previous: string; next: string }): Promise<'compare' | 'tab'>
  choose(choice: 'compare' | 'tab'): void
}

export function openPrompt(): OpenPrompt {
  setActivePinia(createPinia())
  return useOpenWithStore()
}

// ── files opened from outside ────────────────────────────────────────────────

// The tabs and the disk as the route sees them, and what it did there.
export interface Desk {
  // What each path reads as; a path that is not here cannot be read.
  disk: Record<string, Served | null>
  // What the file picker answers.
  picked: Served | null
  // Whether another tab can be opened.
  canHost: boolean
  // The tab on screen is one this route opened.
  isOpenWithTab: boolean
  // The snippet tab of a file opened earlier, which is still open.
  openedTab: { title?: string; name: string; path: string } | null
  // What the person answers when asked whether to compare.
  answer: 'compare' | 'tab'
  readonly asked: { previous: string; next: string }[]
  newTabs: number
  readonly snippets: { draft: Fields; name: string }[]
}

export interface OpenRoute {
  readonly store: ComparisonStore
  readonly desk: Desk
  openFileAsSnippet(): Promise<void>
  openFromCli(files: string[] | null | undefined): Promise<void>
}

function legacyStores(desk: Desk, store: ComparisonStore): object {
  const openedTabs = (): Fields[] =>
    desk.openedTab
      ? [
          {
            kind: 'snippet',
            title: desk.openedTab.title ?? '',
            snippet: {
              initial: { openedPath: desk.openedTab.path, initialName: desk.openedTab.name }
            }
          }
        ]
      : []
  const tabs = {
    canHost: (): boolean => desk.canHost,
    newTab: (): void => {
      Object.assign(desk, { newTabs: desk.newTabs + 1, isOpenWithTab: false })
      store.clear()
    },
    markActiveOpenWith: (isMarked: boolean): void => {
      Object.assign(desk, { isOpenWithTab: isMarked })
    },
    get ['active'](): Fields {
      return { openWith: desk.isOpenWithTab }
    },
    get tabs(): Fields[] {
      return openedTabs()
    },
    openSnippet: (draft: Fields, name: string): void => {
      desk.snippets.push({ draft, name })
    }
  }
  const openWith = {
    ask: async (prompt: { previous: string; next: string }): Promise<string> => {
      desk.asked.push(prompt)
      return Promise.resolve(desk.answer)
    }
  }
  return { diff: store, tabs, openWith }
}

export function openRoute(given: Partial<Desk> = {}): OpenRoute {
  setActivePinia(createPinia())
  localStorage.clear()
  const desk: Desk = {
    disk: {},
    picked: null,
    canHost: true,
    isOpenWithTab: false,
    openedTab: null,
    answer: 'tab',
    asked: [],
    newTabs: 0,
    snippets: [],
    ...given
  }
  Reflect.set(window, 'api', {
    readFile: async (path: string): Promise<Served | null> => {
      if (!(path in desk.disk)) throw new Error(`cannot read ${path}`)
      return Promise.resolve(desk.disk[path] ?? null)
    },
    openFile: async (): Promise<Served | null> => Promise.resolve(desk.picked)
  })
  const store = useDiffStore()
  const stores = legacyStores(desk, store)
  return {
    store,
    desk,
    openFileAsSnippet: () => run(flow.openFileAsSnippet, stores),
    openFromCli: (files) => run(flow.openWithFromCli, stores, files)
  }
}
