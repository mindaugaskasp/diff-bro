export type Outlet =
  'text' | 'none' | 'merge' | 'paste' | 'viewers' | 'waiting' | 'reading' | 'start'

export interface OutletState {
  readonly isTextKept: boolean
  readonly isSnippetInFront: boolean
  readonly isMergeOpen: boolean
  readonly isPaste: boolean
  readonly isReady: boolean
  readonly hasOneSide: boolean
  readonly isReading: boolean
}

const PRECEDENCE: readonly (readonly [Outlet, keyof OutletState])[] = [
  ['text', 'isTextKept'],
  ['none', 'isSnippetInFront'],
  ['merge', 'isMergeOpen'],
  ['paste', 'isPaste'],
  ['viewers', 'isReady'],
  ['waiting', 'hasOneSide'],
  ['reading', 'isReading']
]

// What fills the comparison area, first match wins; the start surface when
// nothing is loaded.
export function outletOf(state: OutletState): Outlet {
  return PRECEDENCE.find(([, flag]) => state[flag])?.[0] ?? 'start'
}
