import { type Ref, ref } from 'vue'
import { type BackdropClose, useBackdropClose } from '../Dialog/useBackdropClose'

interface PopoverOptions {
  readonly onOpen?: () => void
}

type KeyPress = Pick<KeyboardEvent, 'key' | 'stopPropagation'>

export interface Popover {
  readonly open: Ref<boolean>
  readonly toggle: () => void
  readonly close: () => void
  readonly onKeydown: (event: KeyPress) => void
  readonly backdrop: BackdropClose
}

export function usePopover({ onOpen }: PopoverOptions = {}): Popover {
  const open = ref(false)

  function close(): void {
    open.value = false
  }

  function toggle(): void {
    open.value = !open.value
    if (open.value) onOpen?.()
  }

  const backdrop = useBackdropClose(close)

  function onKeydown(event: KeyPress): void {
    if (event.key !== 'Escape' || !open.value) return
    // The same key closes a dialog behind the toolbar; one press must not do both.
    event.stopPropagation()
    close()
  }

  return { open, toggle, close, onKeydown, backdrop }
}
