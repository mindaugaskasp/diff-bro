import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { QuickLookWindowPorts } from '../Application/QuickLookWindowPorts'
import { hideQuickLookChannel } from '../Contract/HideQuickLookChannel'
import { openInMainChannel } from '../Contract/OpenInMainChannel'
import { setQuickLookShortcutChannel } from '../Contract/SetQuickLookShortcutChannel'
import { toggleQuickLookChannel } from '../Contract/ToggleQuickLookChannel'

export function quickLookRoutes(ports: QuickLookWindowPorts): Route[] {
  return [
    route(toggleQuickLookChannel, () => {
      ports.toggle()
      return ok(null)
    }),
    route(setQuickLookShortcutChannel, (accelerator) => ports.bindShortcut(accelerator)),
    route(hideQuickLookChannel, () => {
      ports.hide()
      return ok(null)
    }),
    route(openInMainChannel, (chosen) => {
      ports.openInMain(chosen)
      return ok(null)
    })
  ]
}
