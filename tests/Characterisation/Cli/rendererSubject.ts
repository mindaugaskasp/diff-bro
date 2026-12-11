// The one file that knows where the Cli module's renderer code lives. The suite
// beside it was frozen through the conversion; only these bindings moved.
import type { ComputedRef, Ref } from 'vue'
import { useNameComplete } from '../../../src/Modules/Cli/Renderer/useNameComplete'

export interface Completion {
  // The input being typed into, and the layer behind it that draws the ghost.
  readonly field: Ref<unknown>
  readonly overlay: Ref<unknown>
  readonly ghost: ComputedRef<string>
  readonly onKeydown: (event: unknown) => void
  readonly onScroll: () => void
}

type KeyPress = Parameters<ReturnType<typeof useNameComplete>['onKeydown']>[0]

export function nameCompletion(given: {
  readonly name: Ref<string>
  readonly names: Ref<string[]>
  readonly isReadOnly?: Ref<boolean>
}): Completion {
  const completion = useNameComplete(given)
  return {
    field: completion.inputEl,
    overlay: completion.overlayEl,
    ghost: completion.ghost,
    onKeydown: (event): void => {
      completion.onKeydown(event as KeyPress)
    },
    onScroll: completion.onScroll
  }
}
