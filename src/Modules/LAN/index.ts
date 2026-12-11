import { FrameRouterService } from './Application/FrameRouterService'
import { LanSessionService } from './Application/LanSessionService'
import type { Sockets } from './Application/Ports/Sockets'
import type { SessionSettings } from './Application/SessionSettings'
import type { Endpoint, PeerRow } from './Domain/Peer'
import { platformSockets } from './Infrastructure/platformSockets'

export { FRAME_LIMITS } from './Domain/frameLimits'
export { RateLimit } from './Domain/RateLimit'
export { cleanPeerName } from './Domain/cleanPeerName'
export { shownPeers } from './Domain/shownPeers'
export { burstRunner } from './Infrastructure/burstRunner'
export { connectTo } from './Infrastructure/connectTo'
export { readComputerName } from './Infrastructure/readComputerName'

export interface SessionOpening<TSettings extends SessionSettings> {
  readonly settings: TSettings
  // This computer's own fingerprint: it announces under it, and never lists itself.
  readonly selfFp: string
  readonly onChange: () => void
  readonly log?: ((message: string) => void) | undefined
  readonly now?: (() => number) | undefined
  // The platform's own, unless given.
  readonly sockets?: Sockets | undefined
}

export interface LanSession<TSettings extends SessionSettings> {
  readonly start: () => Promise<unknown>
  readonly stop: () => Promise<unknown>
  readonly apply: (next: TSettings) => Promise<unknown>
  readonly on: FrameRouterService['on']
  readonly accept: FrameRouterService['accept']
  readonly onClosed: FrameRouterService['onClosed']
  readonly onPeerSeen: (handler: (fingerprint: string) => void) => void
  readonly endpointOf: (fingerprint: string) => Endpoint | null
  readonly peers: () => PeerRow[]
  readonly isOnline: () => boolean
  readonly settings: () => TSettings
}

// Sharing on the local network: the one place the app opens sockets. Nothing
// is open until it is started, and turning sharing off closes both.
export function lanSession<TSettings extends SessionSettings>(
  opening: SessionOpening<TSettings>
): LanSession<TSettings> {
  const { settings, selfFp, onChange, log, now = Date.now } = opening
  const frames = new FrameRouterService()
  const sockets = opening.sockets ?? platformSockets(selfFp)
  const session = new LanSessionService({ settings, selfFp, sockets, frames, onChange, log, now })
  return {
    start: () => session.start(),
    stop: () => session.stop(),
    apply: (next) => session.apply(next),
    on: (type, handler): void => {
      frames.on(type, handler)
    },
    accept: (type, check): void => {
      frames.accept(type, check)
    },
    onClosed: (handler): void => {
      frames.onClosed(handler)
    },
    onPeerSeen: (handler): void => {
      session.onPeerSeen(handler)
    },
    endpointOf: (fingerprint) => session.peers.endpointOf(fingerprint),
    peers: () => session.peers.rows(),
    isOnline: () => session.isOnline(),
    settings: () => session.settings()
  }
}
