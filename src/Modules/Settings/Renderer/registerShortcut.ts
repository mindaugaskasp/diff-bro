import type { SettingsStore } from './SettingsStore'
import type { ShortcutDesk } from './ShortcutDesk'
import type { ShortcutVerdict } from './ShortcutVerdict'

const REFUSALS: Readonly<Record<string, string>> = {
  unavailable: 'shortcutCapture.takenByAnotherApp'
}

// A new binding goes to main first, which registers it with the system
// and says if it is taken; only one that was taken on is kept.
export async function registerShortcut(
  ...[store, desk, accelerator]: [SettingsStore, ShortcutDesk, string]
): Promise<ShortcutVerdict> {
  const answer = await desk.register(accelerator)
  if (!answer.ok) {
    return { type: 'error', textKey: REFUSALS[answer.error ?? ''] ?? 'shortcutCapture.unusable' }
  }
  store.setQuickLookShortcut(accelerator)
  return { type: 'ok', textKey: 'shortcutCapture.updated' }
}
