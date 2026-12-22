import type { FrameRouterService } from './FrameRouterService'
import type { Sockets } from './Ports/Sockets'
import type { SessionSettings } from './SessionSettings'

export interface SessionPorts<TSettings extends SessionSettings> {
  readonly settings: TSettings
  readonly selfFp: string
  readonly sockets: Sockets
  readonly frames: FrameRouterService
  readonly onChange: () => void
  readonly log?: ((message: string) => void) | undefined
  readonly now: () => number
}
