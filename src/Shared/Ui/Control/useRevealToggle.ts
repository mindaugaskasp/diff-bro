import { type Ref, nextTick } from 'vue'
import { presentOf } from '../../Kernel/presentOf'

const nextFrame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })

// Chromium moves the caret to the start a moment after a focused input changes type.
export function useRevealToggle(
  field: Readonly<Ref<HTMLInputElement | null>>,
  flipReveal: () => void
): () => Promise<void> {
  return async (): Promise<void> => {
    const input = presentOf(field.value, 'the passphrase input')
    const { selectionStart, selectionEnd } = input
    flipReveal()
    await nextTick()
    await nextFrame()
    input.setSelectionRange(selectionStart, selectionEnd)
  }
}
