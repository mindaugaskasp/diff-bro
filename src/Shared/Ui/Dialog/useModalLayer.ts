import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { presentOf } from '../../Kernel/presentOf'
import { OPEN_DIALOG_COUNT } from './openDialogCount'
import { trapTab } from './trapTab'
import { useFocusReturn } from './useFocusReturn'

export interface ModalLayer {
  // What Tab is kept inside, there from the layer's mount.
  readonly panel: Readonly<Ref<HTMLElement | null>>
  // Escape, pressed while this layer is the top-most.
  readonly onEscape: (pressed: KeyboardEvent) => void
}

const layers: ModalLayer[] = []

// One listener for every modal, on capture: only the top-most layer hears
// Escape and keeps Tab, whatever order the layers mounted in.
function onKeydown(pressed: KeyboardEvent): void {
  const top = presentOf(layers.at(-1), 'a modal layer')
  const panel = presentOf(top.panel.value, 'the modal panel')
  if (pressed.key === 'Tab') trapTab(pressed, panel)
  // An open popover inside the dialog closes on this Escape; the dialog waits for the next.
  else if (pressed.key === 'Escape' && panel.querySelector('.popover') === null)
    top.onEscape(pressed)
}

// A modal on the window's stack: it owns Escape and Tab while it is on top,
// counts among the open dialogs, and hands focus back as it closes.
export function useModalLayer(layer: ModalLayer): void {
  useFocusReturn()
  onMounted(() => {
    if (layers.length === 0) window.addEventListener('keydown', onKeydown, true)
    layers.push(layer)
    OPEN_DIALOG_COUNT.value = layers.length
  })
  onBeforeUnmount(() => {
    layers.splice(layers.indexOf(layer), 1)
    OPEN_DIALOG_COUNT.value = layers.length
    if (layers.length === 0) window.removeEventListener('keydown', onKeydown, true)
  })
}
