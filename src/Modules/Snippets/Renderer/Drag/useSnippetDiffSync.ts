import { watch } from 'vue'
import { type SnippetSide, snippetSource } from '../../Domain/Drag/snippetSource'
import type { SnippetStore } from '../Library/SnippetStore'

type Side = 'left' | 'right'

const SIDES: readonly Side[] = ['left', 'right']

type Linked = SnippetStore['entries'][number] & { readonly id: string }

// The comparison on screen, by what following a snippet needs of it.
export interface ComparisonDesk {
  // The snippet a side came from, or null.
  readonly snippetIdOf: (side: Side) => string | null
  // Takes the side in again, which marks the comparison unsaved.
  readonly receive: (side: Side, source: SnippetSide) => void
}

// Keeps a comparison built from snippets honest while it is on screen: edit
// the snippet and the pane follows. A comparison that silently disagrees
// with the library is worse than one that was never linked.
export function useSnippetDiffSync(store: SnippetStore, desk: ComparisonDesk): void {
  const entryOf = (side: Side): Linked | undefined => {
    const id = desk.snippetIdOf(side)
    return id === null ? undefined : store.entries.find((entry): entry is Linked => entry.id === id)
  }
  // Keyed on the sealed box and not on when it was edited: a time has
  // millisecond granularity, so an edit in the millisecond a snippet was made
  // left the pane stale. The nonce is fresh on every seal. The name rides
  // along because it is the side's label. A deleted snippet leaves the
  // comparison standing: its content is the reader's until they clear it.
  const stamps = (): string =>
    SIDES.map((side) => {
      const entry = entryOf(side)
      return entry ? `${entry.id}:${entry.iv ?? ''}:${entry.name}` : ''
    }).join('|')
  watch(stamps, async () => {
    for (const side of SIDES) {
      const entry = entryOf(side)
      const source = entry ? snippetSource(sideEntry(entry), await store.load(entry.id)) : null
      if (source) desk.receive(side, source)
    }
  })
}

function sideEntry(entry: Linked): Parameters<typeof snippetSource>[0] {
  return { id: entry.id, name: entry.name, ['secret']: entry.secret }
}
