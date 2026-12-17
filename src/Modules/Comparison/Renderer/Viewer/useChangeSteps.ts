import { type ComputedRef, computed, ref, shallowRef } from 'vue'
import { changePlace } from '../../Domain/ChangeStep/changePlace'
import { steppedChangeLine } from '../../Domain/ChangeStep/steppedChangeLine'
import type { LineChange } from '../../Domain/Toolbar/diffLineStats'
import type { DiffEditor } from './DiffEditor'

export interface ChangeSteps {
  readonly count: ComputedRef<number>
  // Counted from one.
  readonly place: ComputedRef<number>
  readonly follow: (editor: DiffEditor) => void
  readonly show: (changes: readonly LineChange[] | null) => void
  readonly step: (delta: 1 | -1) => void
}

export function useChangeSteps(): ChangeSteps {
  const changes = shallowRef<readonly LineChange[]>([])
  const line = ref(1)
  let followed: DiffEditor | null = null
  return {
    count: computed(() => changes.value.length),
    place: computed(() => changePlace(changes.value, line.value)),
    follow(editor): void {
      followed = editor
      editor.onCursor((cursorLine) => {
        line.value = cursorLine
      })
    },
    show(shown): void {
      changes.value = shown ?? []
    },
    step(delta): void {
      const target = steppedChangeLine({ changes: changes.value, line: line.value, delta })
      if (target !== null) followed?.goToLine(target)
    }
  }
}
