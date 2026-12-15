import { type Route, route } from '../../../Shared/Ipc/route'
import type { MailHandoffService } from '../Application/MailHandoffService'
import { keyHandoffChannel } from '../Contract/KeyHandoffChannel'

export function keyHandoffRoute(service: MailHandoffService): Route {
  return route(keyHandoffChannel, (request, caller) => service.handOffKey(request, caller))
}
