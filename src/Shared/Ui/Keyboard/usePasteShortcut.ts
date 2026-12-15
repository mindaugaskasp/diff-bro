import { onBeforeUnmount, onMounted } from 'vue'
import { isEditableTarget } from './isEditableTarget'
import { isPasteChord } from './isPasteChord'

// Ctrl or Cmd+V outside a text field runs onPaste. Not a menu accelerator:
// a global one would fire wherever focus is and break a field's paste.
export function usePasteShortcut(onPaste: () => void): void {
  const handler = (pressed: KeyboardEvent): void => {
    if (!isPasteChord(pressed)) return
    if (isEditableTarget(pressed.target) || isEditableTarget(document.activeElement)) return
    pressed.preventDefault()
    onPaste()
  }
  onMounted(() => {
    window.addEventListener('keydown', handler)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handler)
  })
}
