import type { Ref } from 'vue'
import { acceleratorFromEvent } from '../../../Shared/Kernel/acceleratorFromEvent'
import { isValidAccelerator } from '../../../Shared/Kernel/isValidAccelerator'
import type { ShortcutVerdict } from './ShortcutVerdict'

interface Capturing {
  readonly isCapturing: Ref<boolean>
  readonly verdict: Ref<ShortcutVerdict | null>
  cancel: () => void
  apply: (accelerator: string) => Promise<void>
}

const NO_MODIFIER: ShortcutVerdict = { type: 'error', textKey: 'shortcutCapture.holdAModifier' }

// What a key does while a binding is being captured: Escape gives up, a
// combination that may be a binding is tried, and any other is refused.
export function shortcutKeyHandler(capturing: Capturing): (pressed: KeyboardEvent) => void {
  const { isCapturing, verdict } = capturing
  return (pressed) => {
    if (!isCapturing.value) return
    pressed.preventDefault()
    const accelerator = acceleratorFromEvent(pressed)
    if (pressed.key === 'Escape') capturing.cancel()
    else if (isValidAccelerator(accelerator)) void capturing.apply(accelerator)
    else verdict.value = NO_MODIFIER
  }
}
