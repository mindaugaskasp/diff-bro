import { onBeforeUnmount, onMounted, watch } from 'vue'
import { WindowTooltip } from './WindowTooltip'

// Acting on a control ends its tip, as the OS's did; a wheel moves the
// layout it was measured against.
const listenersOf = (tip: WindowTooltip): [string, (moved: Event) => void][] => [
  [
    'mouseover',
    (moved): void => {
      tip.onOver(moved)
    }
  ],
  [
    'mouseout',
    (moved): void => {
      tip.onOut(moved)
    }
  ],
  [
    'focusin',
    (moved): void => {
      tip.onFocus(moved)
    }
  ],
  ...['focusout', 'keydown', 'pointerdown', 'wheel'].map((name): [string, () => void] => [
    name,
    (): void => {
      tip.hide()
    }
  ])
]

// One tooltip for the whole window: icon buttons opt in with data-tip. The
// native title is drawn by the OS, unseen and unstyled, and in a frameless
// window often never at all. A picture being taken hides it: the bubble
// floats over the diff, where the picture would catch it.
export function useWindowTooltip(isCapturing: () => boolean): WindowTooltip {
  const tip = new WindowTooltip()
  const listeners = listenersOf(tip)
  watch(isCapturing, (isNow) => {
    if (isNow) tip.hide()
  })
  onMounted(() => {
    for (const [name, listener] of listeners) document.addEventListener(name, listener, true)
  })
  onBeforeUnmount(() => {
    tip.hide()
    for (const [name, listener] of listeners) document.removeEventListener(name, listener, true)
  })
  return tip
}
