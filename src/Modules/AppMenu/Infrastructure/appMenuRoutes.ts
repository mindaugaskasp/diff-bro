import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { AppMenuPorts } from '../Application/AppMenuPorts'
import { isPackagedChannel } from '../Contract/IsPackagedChannel'
import { noteMenuViewChannel } from '../Contract/NoteMenuViewChannel'
import { quitAppChannel } from '../Contract/QuitAppChannel'
import { reportIssueChannel } from '../Contract/ReportIssueChannel'
import { setLocaleChannel } from '../Contract/SetLocaleChannel'
import { toggleDevToolsChannel } from '../Contract/ToggleDevToolsChannel'

const titleOf = (sent: unknown): unknown =>
  typeof sent === 'object' && sent !== null ? Reflect.get(sent, 'title') : undefined

export function appMenuRoutes(ports: AppMenuPorts): Route[] {
  return [
    route(toggleDevToolsChannel, (...[, caller]) => {
      ports.toggleDevTools(caller)
      return ok(null)
    }),
    route(quitAppChannel, () => {
      ports.quit()
      return ok(null)
    }),
    route(reportIssueChannel, async (sent, caller) =>
      ok(await ports.reportIssue(caller, titleOf(sent)))
    ),
    route(isPackagedChannel, () => ok(ports.isPackaged())),
    route(setLocaleChannel, (locale) => {
      ports.setLocale(locale)
      return ok(null)
    }),
    route(noteMenuViewChannel, (view) => {
      ports.noteView(view)
      return ok(null)
    })
  ]
}
