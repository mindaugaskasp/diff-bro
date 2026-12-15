import type { QuickLookRow } from './QuickLookRow'

// The tags a row shows as dots: its own, without the one of its format,
// which its icon says already.
export function dotTags(row: Pick<QuickLookRow, 'tags' | 'lang'>, most: number): string[] {
  return (row.tags ?? []).filter((tag) => tag !== row.lang).slice(0, most)
}
