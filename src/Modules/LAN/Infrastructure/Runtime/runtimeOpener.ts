import { randomUUID } from 'node:crypto'
import { OfferReceiverService } from '../../Application/OfferReceiverService'
import { OfferService } from '../../Application/OfferService'
import type { PairingPorts } from '../../Application/Ports/PairingPorts'
import type { FrameCrypto } from '../../Application/Ports/FrameCrypto'
import type { Network } from '../../Application/Ports/Network'
import type { OfferInbox } from '../../Application/Ports/OfferInbox'
import type { PendingNotices } from '../../Application/Ports/PendingNotices'
import type { Sharing } from '../../Application/Ports/Sharing'
import type { Sockets } from '../../Application/Ports/Sockets'
import { RevokeService } from '../../Application/RevokeService'
import type { Runtime } from '../../Application/Runtime'
import type { TrustedSendersService } from '../../Application/TrustedSendersService'
import type { LanSettings } from '../../Domain/Setting/LanSettings'
import type { OfferSummary } from '../../Domain/Offer/Offer'
import { RateLimit } from '../../Domain/Throttle/RateLimit'
import { type LanSession, lanSession } from './lanSession'
import { newPairing } from '../Pairing/newPairing'
import { pairingCodes } from '../Pairing/pairingCodes'
import { platformTimers } from '../Pairing/platformTimers'
import type { PairingView } from '../../Application/PairingView'
import type { Identity } from '../../Application/Ports/Identity'

export interface RuntimeDeps {
  readonly sharing: Sharing
  readonly senders: TrustedSendersService
  readonly inbox: OfferInbox
  readonly pending: PendingNotices
  readonly crypto: FrameCrypto
  readonly connect: Network['connect']
  readonly sockets?: Sockets | undefined
  readonly tellWindows: (channel: string, told: unknown) => void
  // Said after what the network shows may have changed: a burst is told once.
  readonly onChange: () => void
  // Said at once, after someone was added or sharing with them stopped.
  readonly onTrustChanged: () => void
  readonly log: (message: string) => void
  readonly now: () => number
}

const MINUTE_MS = 60_000
const REQUESTS_A_MINUTE = 3
const ITEMS_A_MINUTE = { sender: 10, remote: 30 }

// The name a key is kept under: the one given, with a few characters of the
// key when another key already wears it.
async function labelFor(sharing: Sharing, fingerprint: string, name: string): Promise<string> {
  const plain = await sharing.checkedName(fingerprint, name)
  if (plain !== null) return plain
  const marked = await sharing.checkedName(fingerprint, `${name} (${fingerprint.slice(0, 4)})`)
  return marked ?? fingerprint
}

type Wired = [RuntimeDeps, LanSession<LanSettings>, Identity]

// What pairing asks of the session and of Sharing.
function pairingPortsOf(...[deps, session, identity]: Wired): PairingPorts {
  const { sharing, connect, tellWindows, onTrustChanged, log, now } = deps
  const requests = new RateLimit(REQUESTS_A_MINUTE, MINUTE_MS)
  return {
    identity: {
      fp: identity.pub.fingerprint,
      keyText: sharing.pairingKeyText(identity),
      name: () => session.settings().name
    },
    codes: pairingCodes,
    connect: (fingerprint, handlers): ReturnType<Network['connect']> => {
      const endpoint = session.endpointOf(fingerprint)
      return endpoint ? connect(endpoint, handlers) : Promise.reject(new Error('gone'))
    },
    parseKey: (text) => sharing.parsePairingKey(text),
    storeKey: async (key, fingerprint, name): Promise<void> => {
      await sharing.storeTrusted(key, fingerprint, await labelFor(sharing, fingerprint, name))
      onTrustChanged()
    },
    emit: (view: PairingView): void => {
      tellWindows('lan:pairing', view)
    },
    isVisible: () => session.settings().isEnabled && session.settings().isVisible,
    isRequestAllowed: (remote) => requests.isAllowed(remote, now()),
    newId: randomUUID,
    timers: platformTimers(),
    now,
    log
  }
}

function pairingOn(...wired: Wired): Runtime['pairing'] {
  const [, session] = wired
  const pairing = newPairing(pairingPortsOf(...wired))
  for (const type of ['add-request', 'add-reveal', 'add-result']) session.on(type, pairing.receive)
  session.onClosed(pairing.hangUp)
  return pairing
}

function offersOn(deps: RuntimeDeps, session: LanSession<LanSettings>): OfferService {
  const { sharing, senders, inbox, crypto, connect, tellWindows, now } = deps
  const network = { endpointOf: session.endpointOf, connect }
  const receiver = new OfferReceiverService({
    sharing,
    senders,
    inbox,
    crypto,
    notify: (summary: OfferSummary): void => {
      tellWindows('lan:itemArrived', summary)
    },
    senderLimit: new RateLimit(ITEMS_A_MINUTE.sender, MINUTE_MS),
    remoteLimit: new RateLimit(ITEMS_A_MINUTE.remote, MINUTE_MS),
    now
  })
  session.accept('item', (header) => senders.isTrusted(header['fp']))
  session.on('item', (frame, connection) => void receiver.receive(frame, connection))
  return new OfferService({ sharing, network, inbox, crypto, now })
}

// Wires one session and everything that runs over it, under one identity key.
export function runtimeOpener(
  deps: RuntimeDeps
): (settings: LanSettings, identity: Identity) => Runtime {
  return (settings, identity) => {
    const { sharing, pending, crypto, connect, tellWindows, onChange, onTrustChanged, log } = deps
    const { now, sockets } = deps
    const selfFp = identity.pub.fingerprint
    const session = lanSession({ settings, selfFp, onChange, log, now, sockets })
    const offers = offersOn(deps, session)
    const revoke = new RevokeService({
      sharing,
      network: { endpointOf: session.endpointOf, connect },
      pending,
      crypto,
      forgetOffersFrom: (fingerprint): void => {
        offers.forgetFrom(fingerprint)
      },
      onTrustChanged,
      tellWindows,
      now
    })
    session.on('revoke', (frame, connection) => void revoke.receive(frame, connection))
    session.onPeerSeen((fingerprint) => void revoke.redeliver(fingerprint).catch(() => undefined))
    return { session, pairing: pairingOn(deps, session, identity), offers, revoke }
  }
}
