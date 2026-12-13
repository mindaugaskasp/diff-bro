import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { Tolerance } from '../Domain/SheetDiff/SheetDiff'
import { TOLERANCES } from './tolerances'

export interface ToleranceChoice {
  readonly toleranceId: Ref<string>
  readonly customValue: Ref<unknown>
  readonly customUnit: Ref<string>
  readonly tolerance: ComputedRef<Tolerance | null>
}

// A tolerance typed in. Nothing, what is no number and what is not above
// zero all read as exact: a threshold of zero forgives nothing while
// claiming that a tolerance is set.
function typedTolerance(typed: unknown, unit: string): Tolerance | null {
  const amount = Number(String(typed).trim())
  if (!Number.isFinite(amount) || amount <= 0) return null
  return unit === 'abs' ? { abs: amount } : { pct: amount }
}

export function useToleranceChoice(): ToleranceChoice {
  const toleranceId = ref('exact')
  const customValue = ref<unknown>('')
  const customUnit = ref('pct')
  const tolerance = computed(() => {
    if (toleranceId.value === 'custom') return typedTolerance(customValue.value, customUnit.value)
    return TOLERANCES.find((option) => option.id === toleranceId.value)?.tolerance ?? null
  })
  return { toleranceId, customValue, customUnit, tolerance }
}
