import type { Route } from '../../Shared/Ipc/route'
import { MailHandoffService } from './Application/MailHandoffService'
import type { HandoffPorts } from './Application/Ports/HandoffPorts'
import { keyHandoffRoute } from './Infrastructure/keyHandoffRoute'
import { mailHandoffRoute } from './Infrastructure/mailHandoffRoute'

export type { HandoffPorts } from './Application/Ports/HandoffPorts'
export { isValidEmail } from './Domain/isValidEmail'
export { normalizeEmail } from './Domain/normalizeEmail'

export function mailRoutes(ports: HandoffPorts): Route[] {
  const service = new MailHandoffService(ports)
  return [mailHandoffRoute(service), keyHandoffRoute(service)]
}
