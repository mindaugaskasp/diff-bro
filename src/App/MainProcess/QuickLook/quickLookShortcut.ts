import { globalShortcut } from 'electron'
import { launcherFocus, swapShortcut } from '../../../Modules/QuickLook/index'
import { defaultQuickLookShortcut } from '../../../Shared/Kernel/defaultQuickLookShortcut'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { storedQuickLookShortcut } from '../../../Shared/Kernel/storedQuickLookShortcut'
import { ensureLauncher } from './ensureLauncher'
import { installMenu } from '../AppMenu/installMenu'
import { MENU_LOOK } from '../AppMenu/menuLook'
import { toggleQuickLook } from './toggleQuickLook'

const held: { accelerator: string | null } = { accelerator: null }

// The one thing the shortcut must not interrupt is the Settings field that
// captures a new one: the chord being typed is the input.
function onShortcut(): void {
  if (!ensureLauncher().isVisible() && launcherFocus.isCapturing()) return
  toggleQuickLook()
}

// The View menu's Quick Look-up row shows the binding in force.
function showInMenu(accelerator: string | null): void {
  if (accelerator === held.accelerator) return
  held.accelerator = accelerator
  MENU_LOOK.noteQuickLookKeys(accelerator)
  installMenu()
}

// Invalid is not a binding at all; unavailable is one another app holds. On
// either, the binding in force stays.
function bind(accelerator: unknown): Result<null, 'invalid' | 'unavailable'> {
  const swapped = swapShortcut({
    current: held.accelerator,
    next: accelerator,
    hasRegistered: (binding) => globalShortcut.register(binding, onShortcut),
    unregister: (binding): void => {
      globalShortcut.unregister(binding)
    }
  })
  showInMenu(swapped.current)
  return swapped.ok ? ok(null) : err(swapped.error)
}

// The launcher's global shortcut.
export const QUICK_LOOK_SHORTCUT = {
  bind,
  // The binding chosen in Settings, else the platform's own.
  start: (stored: unknown): void => {
    const fallback = defaultQuickLookShortcut(process.platform)
    if (!bind(storedQuickLookShortcut(stored, fallback)).ok) bind(fallback)
  }
}
