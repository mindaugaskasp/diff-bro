import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { QuickLookWindowPorts } from '../Application/QuickLookWindowPorts'
import { fitQuickLookChannel } from '../Contract/FitQuickLookChannel'
import { hideQuickLookChannel } from '../Contract/HideQuickLookChannel'
import { openInMainChannel } from '../Contract/OpenInMainChannel'
import { pointQuickLookChannel } from '../Contract/PointQuickLookChannel'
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
    }),
    route(fitQuickLookChannel, (size) => {
      ports.fit(size)
      return ok(null)
    }),
    route(pointQuickLookChannel, (pointed) => {
      ports.letPointerThrough(!pointed.isOverCard)
      return ok(null)
    })
  ]
}
