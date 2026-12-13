import { type Ref, ref } from 'vue'
import { useFrameFollow } from './useFrameFollow'

const INSET = 16

// The top of the comparison pane, inset, while the card is shown.
export function followPaneTop(isShown: Readonly<Ref<boolean>>): Ref<number> {
  const top = ref(INSET)
  useFrameFollow(
    () => (isShown.value ? true : null),
    () => {
      const pane = document.querySelector('[data-tour="pane"]')
      top.value = Math.round((pane?.getBoundingClientRect().top ?? 0) + INSET)
    },
    () => undefined
  )
  return top
}
