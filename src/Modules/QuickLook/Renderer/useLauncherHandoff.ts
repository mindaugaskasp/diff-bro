import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { useCopyFeedback } from '../../../Shared/Ui/Control/useCopyFeedback'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { HandoffPorts } from './HandoffPorts'
import { useFadeOut } from './useFadeOut'

const HIDE_AFTER_COPY_MS = 350

export interface Handoff {
  readonly isClosing: Ref<boolean>
  readonly isCopied: ComputedRef<boolean>
  // What was taken and on which row, so the cue shows on that row.
  readonly copiedName: Ref<string>
  readonly copiedIndex: Ref<number>
  copy: (row: number) => Promise<void>
  confirmLine: (name: string) => void
  animateOut: () => void
  // The card fades, then the exit runs in place of the hide.
  fadeOutThen: (exit: () => void) => void
  reset: () => void
}

// Names what was taken and where, lights the cue, and hides the card
// after a pause.
function confirmer(confirming: {
  readonly copiedName: Ref<string>
  readonly copiedIndex: Ref<number>
  readonly flash: () => void
  readonly animateOut: () => void
}): (name: string, row: number) => void {
  const { copiedName, copiedIndex } = confirming
  return (name, row) => {
    copiedName.value = name
    copiedIndex.value = row
    confirming.flash()
    setTimeout(confirming.animateOut, HIDE_AFTER_COPY_MS)
  }
}

// The whole body of the row's snippet, copied through main; nothing for
// a row that is no snippet, a body that will not load, or a refusal.
function copier(
  ...[ports, results, confirm]: [
    HandoffPorts,
    { readonly ['value']: readonly QuickLookRow[] },
    (name: string, row: number) => void
  ]
): (row: number) => Promise<void> {
  return async (row) => {
    const chosen = results.value[row]
    if (chosen?.kind !== 'snippet') return
    const text = await ports.load(chosen.id)
    if (text === null || !(await ports.copyText(text)).ok) return
    confirm(chosen.name ?? '', row)
  }
}

// "Take it and get out of the way": a copy and the dismissal are one
// concern, for every copy ends in one.
export function useLauncherHandoff(
  ports: HandoffPorts,
  results: { readonly ['value']: readonly QuickLookRow[] }
): Handoff {
  const fade = useFadeOut()
  const animateOut = (): void => {
    fade.fadeOutThen(ports.hide)
  }
  const feedback = useCopyFeedback()
  const copiedName = ref('')
  const copiedIndex = ref(-1)
  const confirm = confirmer({ copiedName, copiedIndex, flash: feedback.flash, animateOut })
  return {
    ...fade,
    isCopied: computed(() => feedback.copied.value !== false),
    copiedName,
    copiedIndex,
    animateOut,
    // A copy of some lines names them, and has no row.
    confirmLine: (name): void => {
      confirm(name, -1)
    },
    copy: copier(ports, results, confirm),
    reset: (): void => {
      fade.reset()
      copiedName.value = ''
      copiedIndex.value = -1
    }
  }
}
