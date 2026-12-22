import { type ComputedRef, computed, ref, watch } from 'vue'
import { steppedIndex } from '../../Kernel/steppedIndex'
import type { ChangeStepRequest } from '../../Ports/ChangeStepRequest'

interface WalkedChange {
  readonly key: string
}

interface Walked<TChange> {
  // In the order they are stepped through.
  readonly changes: () => readonly TChange[]
  // The step a command last asked for.
  readonly stepRequest: () => ChangeStepRequest | null
  readonly reveal: (change: TChange) => void
}

export interface ChangeWalk<TChange> {
  readonly count: ComputedRef<number>
  // Counted from one.
  readonly place: ComputedRef<number>
  readonly current: ComputedRef<TChange | null>
  readonly step: (delta: 1 | -1) => void
}

// The place kept among a viewer's changes. It follows its change through a
// new list, and falls to the first where that change is gone.
export function useChangeWalk<TChange extends WalkedChange>(
  walked: Walked<TChange>
): ChangeWalk<TChange> {
  const key = ref<string | null>(null)
  const changes = computed(walked.changes)
  const index = computed(() =>
    Math.max(
      0,
      changes.value.findIndex((change) => change.key === key.value)
    )
  )
  const step = (delta: 1 | -1): void => {
    const total = changes.value.length
    const next = changes.value[steppedIndex({ index: index.value, delta, total })]
    if (!next) return
    key.value = next.key
    walked.reveal(next)
  }
  watch(walked.stepRequest, (request) => {
    if (request) step(request.delta)
  })
  return {
    count: computed(() => changes.value.length),
    place: computed(() => index.value + 1),
    current: computed(() => changes.value[index.value] ?? null),
    step
  }
}
