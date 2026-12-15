import { type Route, route } from '../../../Shared/Ipc/route'
import type { MailHandoffService } from '../Application/MailHandoffService'
import { mailHandoffChannel } from '../Contract/MailHandoffChannel'

export function mailHandoffRoute(service: MailHandoffService): Route {
  return route(mailHandoffChannel, (request, caller) => service.handOffDiff(request, caller))
}
