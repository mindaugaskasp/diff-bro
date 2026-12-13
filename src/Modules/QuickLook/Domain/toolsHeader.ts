import type { QuickLookRow } from './QuickLookRow'

// The row the tools fold under, with how many there are.
export function toolsHeader(count: number, nameKey: string): QuickLookRow {
  return { kind: 'tools', id: '__tools__', nameKey, count }
}
