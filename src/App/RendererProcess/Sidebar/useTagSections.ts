import { type Ref, ref, unref } from 'vue'
import { storeText } from '../Persistence/storeText'
import { storedText } from '../Persistence/storedText'

// Which tag sections are closed, per list (#121), so a tag that appears
// later starts open.
const KEY = 'tagSections'

type Closed = Readonly<Record<string, unknown>>

function allClosed(): Closed {
  try {
    const all: unknown = JSON.parse(storedText(KEY) ?? '{}')
    return typeof all === 'object' && all !== null ? { ...all } : {}
  } catch {
    return {}
  }
}

const pathsOf = (held: unknown): string[] =>
  Array.isArray(held) ? held.filter((path): path is string => typeof path === 'string') : []

// A search opens every section while it lasts, and changes nothing kept.
export function useTagSections(
  panel: 'snippets' | 'diffs',
  isSearching: Readonly<Ref<boolean>> | boolean = false
): { isOpen: (path: string) => boolean; toggle: (path: string) => void } {
  const closed = ref(new Set(pathsOf(allClosed()[panel])))
  const toggle = (path: string): void => {
    const next = new Set(closed.value)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    closed.value = next
    storeText(KEY, JSON.stringify({ ...allClosed(), [panel]: [...next] }))
  }
  return { isOpen: (path) => unref(isSearching) || !closed.value.has(path), toggle }
}
