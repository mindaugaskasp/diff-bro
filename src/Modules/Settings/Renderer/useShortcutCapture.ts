import { type Ref, onBeforeUnmount, ref } from 'vue'
import { registerShortcut } from './registerShortcut'
import { shortcutKeyHandler } from './shortcutKeyHandler'
import type { SettingsStore } from './SettingsStore'
import type { ShortcutDesk } from './ShortcutDesk'
import type { ShortcutVerdict } from './ShortcutVerdict'

interface ShortcutCapture {
  isCapturing: Ref<boolean>
  verdict: Ref<ShortcutVerdict | null>
  start: () => void
  stop: () => void
  apply: (accelerator: string) => Promise<void>
  onKeydown: (pressed: KeyboardEvent) => void
}

// The capture of a new binding for the quick look-up.
export function useShortcutCapture(store: SettingsStore, desk: ShortcutDesk): ShortcutCapture {
  const isCapturing = ref(false)
  const verdict = ref<ShortcutVerdict | null>(null)
  const turn = (isOn: boolean): void => {
    isCapturing.value = isOn
    desk.silence(isOn)
  }
  const stop = (): void => {
    turn(false)
  }
  const apply = async (accelerator: string): Promise<void> => {
    verdict.value = await registerShortcut(store, desk, accelerator)
    stop()
  }
  // Closing the settings while capturing does not always take the focus
  // first, and a silence left on mutes the binding for the session.
  onBeforeUnmount(stop)
  return {
    isCapturing,
    verdict,
    apply,
    stop,
    start: (): void => {
      verdict.value = null
      turn(true)
    },
    onKeydown: shortcutKeyHandler({ isCapturing, verdict, cancel: stop, apply })
  }
}
