import type { Tolerance } from '../Domain/SheetDiff/SheetDiff'

export interface ToleranceOption {
  readonly id: string
  readonly label: string
  readonly tolerance: Tolerance | null
}

// How close two numbers must be to count as one figure. An absolute floor
// kills the noise of float rounding; a percentage is what materiality
// means. Neither covers the other. The last is the threshold an engagement
// set, which is never one of four numbers.
export const TOLERANCES: readonly ToleranceOption[] = [
  { id: 'exact', label: 'Exact', tolerance: null },
  { id: 'abs', label: '±0.01', tolerance: { abs: 0.01 } },
  { id: 'half', label: '±0.5%', tolerance: { pct: 0.5 } },
  { id: 'one', label: '±1%', tolerance: { pct: 1 } },
  { id: 'custom', label: 'Custom', tolerance: null }
]
