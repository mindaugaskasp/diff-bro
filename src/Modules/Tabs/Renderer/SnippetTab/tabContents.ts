// What a mounted snippet tab shows now, edits not yet saved among it.
export interface TabContent {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly isSecret: boolean
  // Set only while the tab matches the saved snippet.
  readonly snippetId: string | null
}

interface Mounted {
  readonly read: () => TabContent
  readonly write: ((text: string) => void) | undefined
}

const mounted = new Map<string, Mounted>()

// The tabs mounted in the main area, by id: each registers how it is read
// and, where it takes text, how it is written.
export const tabContents = {
  register: (tabId: string, read: () => TabContent, write?: (text: string) => void): void => {
    mounted.set(tabId, { read, write })
  },
  unregister: (tabId: string): void => {
    mounted.delete(tabId)
  },
  of: (tabId: string): TabContent | null => mounted.get(tabId)?.read() ?? null,
  hasWriter: (tabId: string): boolean => mounted.get(tabId)?.write !== undefined,
  // Replaces what a tab shows, where it takes text.
  fill: (tabId: string, text: string): void => {
    mounted.get(tabId)?.write?.(text)
  },
  // The side of a comparison an open snippet tab becomes; null for one
  // that is gone or hidden.
  snippetSource: (tabId: string): object | null => {
    const shown = mounted.get(tabId)?.read()
    if (!shown || shown.isSecret) return null
    return { path: null, name: shown.name, content: shown.content, snippetId: shown.snippetId }
  }
}
