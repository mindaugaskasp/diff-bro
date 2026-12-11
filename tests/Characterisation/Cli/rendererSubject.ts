// The one file that knows where the Cli module's renderer code lives. The suite
// beside it is frozen through the conversion; only these bindings move.
import type { ComputedRef, Ref } from 'vue'
import { useNameComplete } from '../../../src/renderer/src/composables/useNameComplete.js'

export interface Completion {
  // The input being typed into, and the layer behind it that draws the ghost.
  readonly field: Ref<unknown>
  readonly overlay: Ref<unknown>
  readonly ghost: ComputedRef<string>
  readonly onKeydown: (event: unknown) => void
  readonly onScroll: () => void
}

export function nameCompletion(given: {
  readonly name: Ref<string>
  readonly names: Ref<string[]>
  readonly isReadOnly?: Ref<boolean>
}): Completion {
  const legacy = (useNameComplete as (options: unknown) => Record<string, unknown>)({
    name: given.name,
    names: given.names,
    ['readonly']: given.isReadOnly
  })
  return {
    field: legacy['inputEl'] as Ref<unknown>,
    overlay: legacy['overlayEl'] as Ref<unknown>,
    ghost: legacy['ghost'] as ComputedRef<string>,
    onKeydown: legacy['onKeydown'] as (event: unknown) => void,
    onScroll: legacy['onScroll'] as () => void
  }
}
