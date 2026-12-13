import type { Route } from '../../Shared/Ipc/route'
import { TrustedSendersService } from './Application/TrustedSendersService'
import { burstRunner } from './Infrastructure/Discovery/burstRunner'
import type { LanPorts } from './Infrastructure/Runtime/LanPorts'
import { lanRoutes } from './Infrastructure/Runtime/lanRoutes'
import { newSharingService } from './Infrastructure/Runtime/newSharingService'

export type { Identity, Sharing } from './Application/Ports/Sharing'
export type { TrustedKey } from './Domain/Delivery/TrustedKey'
export type { LanPorts } from './Infrastructure/Runtime/LanPorts'
export { lanSession } from './Infrastructure/Runtime/lanSession'

const CHANGE_SETTLE_MS = 100
const TRUST_REFRESH_MS = 30_000

const idle = (): void => undefined
const messageOf = (fault: unknown): string =>
  fault instanceof Error ? fault.message : String(fault)

// Sharing on the local network. It is the one place the app opens sockets:
// none until it is started, and turning it off in Settings closes both.
export interface LanModule {
  readonly routes: Route[]
  // Reads the settings and opens the sockets, when sharing is on.
  readonly start: () => void
  readonly stop: () => Promise<unknown>
}

export function startLan(ports: LanPorts): LanModule {
  const { sharing, clipboardText, tellWindows, reportFault } = ports
  const senders = new TrustedSendersService(sharing)
  const announcer = { now: idle, settled: idle }
  const service = newSharingService({
    ports,
    senders,
    onChange: (): void => {
      announcer.settled()
    },
    onTrustChanged: (): void => {
      announcer.now()
    }
  })
  const report = (fault: unknown): void => {
    reportFault(messageOf(fault))
  }
  // One spoofed packet can carry many records; each would otherwise re-read the trust store.
  announcer.now = (): void => void service.announceChange().catch(() => undefined)
  announcer.settled = burstRunner(announcer.now, CHANGE_SETTLE_MS)
  setInterval(() => void senders.refresh().catch(() => undefined), TRUST_REFRESH_MS).unref()
  ports.onIdentityChanged(() => void service.restartOnNewKey().catch(report))
  return {
    routes: lanRoutes({ sharing: service, clipboardText, tellWindows }),
    start: (): void => {
      service.start().catch(report)
    },
    stop: () => service.current()?.session.stop() ?? Promise.resolve()
  }
}
