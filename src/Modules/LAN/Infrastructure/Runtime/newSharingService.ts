import type { Runtime } from '../../Application/Runtime'
import { SharingService } from '../../Application/SharingService'
import type { TrustedSendersService } from '../../Application/TrustedSendersService'
import { connectToPeer } from '../Connection/connectToPeer'
import { frameCrypto } from '../FrameCrypto/frameCrypto'
import type { LanPorts } from './LanPorts'
import { OfferInboxGateway } from '../Storage/OfferInboxGateway'
import { PendingNoticesGateway } from '../Storage/PendingNoticesGateway'
import { readComputerName } from './readComputerName'
import { runtimeOpener } from './runtimeOpener'
import { SettingsFileGateway } from '../Storage/SettingsFileGateway'

export interface Wiring {
  readonly ports: LanPorts
  readonly senders: TrustedSendersService
  readonly onChange: () => void
  readonly onTrustChanged: () => void
}

// The sharing service over the module's own files and the platform's sockets.
export function newSharingService({ ports, senders, ...said }: Wiring): SharingService<Runtime> {
  const { sharing, profileFile, tellWindows, log } = ports
  const openRuntime = runtimeOpener({
    sharing,
    senders,
    inbox: new OfferInboxGateway(() => profileFile('lan-inbox')),
    pending: new PendingNoticesGateway(() => profileFile('lan-notices.json')),
    crypto: frameCrypto,
    connect: ports.connect ?? connectToPeer,
    sockets: ports.sockets,
    tellWindows,
    ...said,
    log,
    now: Date.now
  })
  return new SharingService({
    files: new SettingsFileGateway(() => profileFile('lan.json')),
    sharing,
    computerName: () => readComputerName(ports.computer),
    openRuntime,
    refreshSenders: () => senders.refresh(),
    tellWindows,
    now: Date.now
  })
}
