import type { QuickLookWindowPorts } from '../../../Modules/QuickLook/index'
import { dismissQuickLook } from './dismissQuickLook'
import { fitLauncher } from './fitLauncher'
import { letPointerThrough } from './letPointerThrough'
import { openInMain } from './openInMain'
import { QUICK_LOOK_SHORTCUT } from './quickLookShortcut'
import { toggleQuickLook } from './toggleQuickLook'

export function quickLookPortsOf(): QuickLookWindowPorts {
  return {
    toggle: toggleQuickLook,
    hide: dismissQuickLook,
    bindShortcut: QUICK_LOOK_SHORTCUT.bind,
    openInMain,
    fit: fitLauncher,
    letPointerThrough
  }
}
