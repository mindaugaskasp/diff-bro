import { finishedNodes } from './finishedNodes'
import { isPlaced } from './isPlaced'
import { placingParts } from './placingParts'
import { tagPath } from '../Tag/tagPath'
import type { TagTree, Taggable, TreeOptions } from './TagTree'
import type { Growing } from './Growing'

interface Scope<TEntry> {
  readonly within: string
  readonly isNested: boolean
  readonly tagsOf: (entry: TEntry) => readonly string[]
}

function scopeOf<TEntry extends Taggable>(options: TreeOptions<TEntry>): Scope<TEntry> {
  const allTags = (entry: TEntry): readonly string[] => entry.tags ?? []
  return {
    within: options.within ?? '',
    isNested: options.isNested ?? false,
    tagsOf: options.tagsOf ?? allTags
  }
}

function isInside(tag: string, within: string): boolean {
  const path = tagPath(tag).join('/')
  return within === '' || path === within || path.startsWith(`${within}/`)
}

// Scoped to a tag that is not one of the entry's own (a format tag), the
// entry is placed by it.
function placingTags<TEntry extends Taggable>(entry: TEntry, scope: Scope<TEntry>): string[] {
  const isInScope = (tag: string): boolean => isInside(tag, scope.within)
  const own = scope.tagsOf(entry).filter(isInScope)
  if (own.length > 0 || scope.within === '') return own
  return (entry.tags ?? []).filter(isInScope)
}

// Starred entries sit in favourites only; the rest under every tag they
// carry, in the order given; anything with no tag in untagged.
export function buildTagTree<TEntry extends Taggable>(
  entries: readonly TEntry[],
  options: TreeOptions<TEntry> = {}
): TagTree<TEntry> {
  const scope = scopeOf(options)
  const roots = new Map<string, Growing<TEntry>>()
  const favorites = entries.filter((entry) => entry.favorite === true)
  const untagged: TEntry[] = []
  for (const entry of entries.filter((listed) => listed.favorite !== true)) {
    const parts = placingParts(placingTags(entry, scope), scope.isNested)
    const placed = parts.map((path) => isPlaced(roots, entry, path))
    if (scope.within === '' && !placed.some(Boolean)) untagged.push(entry)
  }
  return { favorites, sections: finishedNodes(roots), untagged }
}
