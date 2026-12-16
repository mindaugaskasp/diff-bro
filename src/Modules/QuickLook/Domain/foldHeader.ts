import type { QuickLookRow } from './QuickLookRow'

export type Fold = 'tools' | 'library'

const FOLD_IDS: Readonly<Record<Fold, string>> = { tools: '__tools__', library: '__library__' }

export function foldHeader(fold: Fold, count: number, nameKey: string): QuickLookRow {
  return { kind: fold, id: FOLD_IDS[fold], nameKey, count }
}
