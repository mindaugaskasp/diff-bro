import { type Ref, getCurrentInstance, onBeforeUnmount, ref } from 'vue'

interface EscapePress {
  readonly key: string
  readonly stopPropagation?: () => void
}

interface HoverReveal {
  readonly open: Ref<boolean>
  enter: () => void
  leave: () => void
  onKeydown: (pressed: EscapePress) => void
}

// Escape on the popover itself closes it, and goes no further.
const escapeOf =
  (open: Readonly<Ref<boolean>>, close: () => void) =>
  (pressed: EscapePress): void => {
    if (pressed.key !== 'Escape' || !open.value) return
    pressed.stopPropagation?.()
    close()
  }

// Open while hovered or focused, with a short grace so the pointer can
// travel from the trigger into the popover. Escape closes it at once.
export function useHoverReveal({ closeMs = 120 }: { readonly closeMs?: number } = {}): HoverReveal {
  const open = ref(false)
  const timer = { id: 0 }
  const cancel = (): void => {
    window.clearTimeout(timer.id)
  }
  // Hover moves no focus, so Escape is heard on the window while open.
  const onWindowKey = (pressed: KeyboardEvent): void => {
    if (pressed.key === 'Escape') close()
  }
  function close(): void {
    cancel()
    open.value = false
    window.removeEventListener('keydown', onWindowKey, true)
  }
  const enter = (): void => {
    cancel()
    if (!open.value) window.addEventListener('keydown', onWindowKey, true)
    open.value = true
  }
  const leave = (): void => {
    cancel()
    timer.id = window.setTimeout(close, closeMs)
  }
  if (getCurrentInstance()) onBeforeUnmount(close)
  return { open, enter, leave, onKeydown: escapeOf(open, close) }
}
