import { orderedRows } from '../../../../Shared/Ui/Row/orderedRows'
import { cleanTag } from '../../Domain/Tag/cleanTag'
import { languageOf } from '../../Domain/Language/languageOf'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { ReaderActions, SnippetSelf, TagRow } from './SnippetStore'
import type { SnippetStorePorts } from './SnippetStorePorts'

const byRecency = (first: SnippetEntry, second: SnippetEntry): number =>
  (second.createdAt ?? 0) - (first.createdAt ?? 0)

function groupOf(entries: readonly SnippetEntry[], isStarred: boolean): SnippetEntry[] {
  const members = entries.filter((entry) => (entry.favorite === true) === isStarred)
  return orderedRows(members, byRecency)
}

function tagRows({ tags, entries }: SnippetSelf): TagRow[] {
  const counts = new Map<string, number>()
  for (const tag of entries.flatMap((entry) => entry.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return Object.entries(tags)
    .flatMap(([name, { color, rank }]) => {
      const count = counts.get(name) ?? 0
      return count > 0 ? [{ name, color, rank, count }] : []
    })
    .toSorted((first, second) => second.rank - first.rank)
}

export function readerActions({ desk }: SnippetStorePorts): ReaderActions & ThisType<SnippetSelf> {
  return {
    hasDiagrams(): boolean {
      return this.entries.some((entry) => languageOf(entry) === 'mermaid')
    },
    favorites(): SnippetEntry[] {
      return groupOf(this.entries, true)
    },
    others(): SnippetEntry[] {
      return groupOf(this.entries, false)
    },
    tagList(): TagRow[] {
      return tagRows(this)
    },
    defaultCount(): number {
      return this.entries.filter((entry) => entry.tags.length === 0).length
    },
    colorOf(name): string | null {
      return this.tags[cleanTag(name)]?.color ?? null
    },
    taggedCount(name): { snippets: number; diffs: number } {
      const tag = cleanTag(name)
      return {
        snippets: this.entries.filter((entry) => entry.tags.includes(tag)).length,
        diffs: desk.savedDiffs.countTagged(tag)
      }
    }
  }
}
