import { stepOfKey } from '../Domain/Region/stepOfKey'

const isInDialog = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[role="dialog"]') !== null

// Binds the stepping key to the window and answers what unbinds it. The view
// fills the window, so a dialog over it owns the keyboard: stepping the
// merge underneath would also pull the focus out of the dialog.
export function bindMergeKeys(step: (delta: number) => void): () => void {
  const onKey = (event: KeyboardEvent): void => {
    const delta = stepOfKey(event)
    if (delta === 0 || isInDialog(event.target)) return
    event.preventDefault()
    step(delta)
  }
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('keydown', onKey)
  }
}
