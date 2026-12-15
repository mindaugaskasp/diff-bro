import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { AppConnectService } from '../Application/AppConnectService'
import type { ConnectionService } from '../Application/ConnectionService'
import { claudeActivityChannel } from '../Contract/ClaudeActivityChannel'
import { claudeAppsChannel } from '../Contract/ClaudeAppsChannel'
import { claudeConnectionChannel } from '../Contract/ClaudeConnectionChannel'
import { clearClaudeActivityChannel } from '../Contract/ClearClaudeActivityChannel'
import { connectClaudeAppChannel } from '../Contract/ConnectClaudeAppChannel'
import { inboxDiscardChannel } from '../Contract/InboxDiscardChannel'
import { inboxListChannel } from '../Contract/InboxListChannel'
import { inboxReadChannel } from '../Contract/InboxReadChannel'
import { setClaudeConnectionChannel } from '../Contract/SetClaudeConnectionChannel'

function connectionRoutes(connection: ConnectionService): Route[] {
  return [
    route(claudeConnectionChannel, async () => ok(await connection.state())),
    route(setClaudeConnectionChannel, (asked) => connection.change(asked)),
    route(claudeActivityChannel, () => ok(connection.activity())),
    route(clearClaudeActivityChannel, () => {
      connection.clearActivity()
      return ok(null)
    }),
    route(inboxListChannel, async () => ok(await connection.proposals())),
    route(inboxReadChannel, async ({ id }) => ok(await connection.proposal(id))),
    route(inboxDiscardChannel, ({ id }) => ok(connection.isDiscarded(id)))
  ]
}

export function claudeRoutes(connection: ConnectionService, apps: AppConnectService): Route[] {
  return [
    ...connectionRoutes(connection),
    route(claudeAppsChannel, () => ok(apps.state())),
    route(connectClaudeAppChannel, ({ target }, caller) => apps.connect(target, caller))
  ]
}
