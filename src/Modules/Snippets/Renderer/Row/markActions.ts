import { rowColorId } from '../../Domain/RowColor/rowColorId'
import type { EntryActions, SnippetSelf } from '../Library/SnippetStore'

type Marking = Pick<EntryActions, 'setSnippetColor' | 'setSnippetSecret'>

// What a row's colour becomes: a name, null to clear it, or undefined when
// the ask is refused or changes nothing.
function colorAfter(kept: string | undefined, asked: string | null): string | null | undefined {
  const next = rowColorId(asked)
  if (asked !== null && next === null) return undefined
  return (kept ?? null) === next ? undefined : next
}

// Row-menu metadata, which never seals again. A cleared colour is absent,
// never the word for none.
export function markActions(): Marking & ThisType<SnippetSelf> {
  return {
    // Only null clears. A name that is not in the palette is refused:
    // treating it as a clear would let a stale name wipe a colour a reader
    // had picked.
    setSnippetColor(id, color): void {
      const entry = this.entries.find((kept) => kept.id === id)
      const next = entry && colorAfter(entry.color, color)
      if (!entry || next === undefined) return
      if (next === null) Reflect.deleteProperty(entry, 'color')
      else entry.color = next
      this.persist()
    },
    setSnippetSecret(id, isSecret): void {
      const entry = this.entries.find((kept) => kept.id === id)
      if (!entry) return
      entry.secret = isSecret
      this.persist()
    }
  }
}
