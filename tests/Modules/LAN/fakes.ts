import { generateKeyPairSync } from 'node:crypto'
import type { Connection } from '../../../src/Modules/LAN/Application/Ports/Connection'
import type {
  Arrival,
  KeptOffer,
  OfferInbox
} from '../../../src/Modules/LAN/Application/Ports/OfferInbox'
import type { Sharing } from '../../../src/Modules/LAN/Application/Ports/Sharing'
import type { Header } from '../../../src/Modules/LAN/Domain/Frame/Header'
import type { TrustedKey } from '../../../src/Modules/LAN/Domain/Delivery/TrustedKey'
import { ttlRefusal } from '../../../src/Modules/Sharing/Domain/Expiry/ttlRefusal'
import type { Identity } from '../../../src/Modules/LAN/Application/Ports/Identity'

export const ANA = 'aa'.repeat(16)
export const BEN = 'bb'.repeat(16)
export const SELF = 'ff'.repeat(16)
export const NOW = 1_700_000_000_000

export interface Keys {
  readonly priv: { readonly sign: string }
  readonly sign: string
}

// A signing key pair, as the platform makes one.
export function newKeys(): Keys {
  const pair = generateKeyPairSync('ed25519')
  return {
    priv: { sign: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString() },
    sign: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString()
  }
}

export interface World {
  trusted: TrustedKey[]
  readonly secretIds: string[]
  readonly stored: { key: unknown; fingerprint: string; label: string }[]
  readonly takenNames: string[]
  // What a sealed thing opens to, by the text it holds.
  readonly sealedBy: Map<string, { entry: unknown; signer: string }>
}

export const newWorld = (trusted: TrustedKey[] = []): World => ({
  trusted,
  secretIds: [],
  stored: [],
  takenNames: [],
  sealedBy: new Map()
})

// Sharing, as much of it as the network needs: sealing is naming what was sealed.
export function sharingOver(world: World, own: Keys): Sharing {
  const identity: Identity = { priv: own.priv, pub: { fingerprint: SELF } }
  return {
    identity: () => Promise.resolve(identity),
    trustedKeys: () => Promise.resolve([...world.trusted]),
    storeTrusted: (key, fingerprint, label): Promise<void> => {
      world.stored.push({ key, fingerprint, label })
      return Promise.resolve()
    },
    removeTrusted: (fingerprint): Promise<void> => {
      Object.assign(world, {
        trusted: world.trusted.filter((known) => known.fingerprint !== fingerprint)
      })
      return Promise.resolve()
    },
    checkedName: (_fingerprint, label) =>
      Promise.resolve(world.takenNames.includes(label) ? null : label),
    pairingKeyText: () => `key-${SELF}`,
    parsePairingKey: (text): { fp: string; key: unknown } => {
      if (!text.startsWith('key-')) throw new Error('bad key')
      return { fp: text.slice(4), key: { text } }
    },
    sealedEntry: (entry, _identity, recipients) => ({
      entry,
      signer: SELF,
      audience: recipients.map((recipient) => recipient.fingerprint)
    }),
    openedEntry: (sealed): ReturnType<Sharing['openedEntry']> => {
      const found = world.sealedBy.get(String(sealed))
      const label = world.trusted.find((known) => known.fingerprint === found?.signer)?.label
      return Promise.resolve(found && label !== undefined ? { ...found, from: label } : null)
    },
    ttlFault: (entry) => ttlRefusal(entry, NOW),
    isSecretSnippet: (snippetId) => world.secretIds.includes(snippetId)
  }
}

export interface Wire extends Connection {
  readonly sent: Header[]
  readonly seen: { closes: number; destroys: number }
}

// A connection that records what was done to it.
export function wire(remote = '192.168.1.9'): Wire {
  const sent: Header[] = []
  const seen = { closes: 0, destroys: 0 }
  return {
    remote,
    sent,
    seen,
    send: (header): void => {
      sent.push(header)
    },
    close: (): void => {
      seen.closes += 1
    },
    destroy: (): void => {
      seen.destroys += 1
    }
  }
}

// An inbox in memory.
export function inboxOf(kept: KeptOffer[] = []): OfferInbox & { readonly arrivals: Arrival[] } {
  const arrivals: Arrival[] = []
  return {
    arrivals,
    isOfferId: (id): id is string => typeof id === 'string' && id.startsWith('offer-'),
    keep: (arrival): { id: string } => {
      arrivals.push(arrival)
      const id = `offer-${String(kept.length + 1)}`
      kept.push({
        v: 1,
        id,
        fromFp: arrival.fromFp,
        receivedAt: arrival.now,
        sealed: arrival.sealed
      })
      return { id }
    },
    offerAt: (id) => kept.find((offer) => offer.id === id) ?? null,
    offers: () => [...kept],
    remove: (id): void => {
      const index = kept.findIndex((offer) => offer.id === id)
      if (index !== -1) kept.splice(index, 1)
    },
    removeFrom: (fromFp): void => {
      for (const offer of kept.filter((held) => held.fromFp === fromFp)) {
        kept.splice(kept.indexOf(offer), 1)
      }
    }
  }
}

export const comparison = (changes: object = {}): Readonly<Record<string, unknown>> => ({
  kind: 'diff',
  name: 'Before/after',
  createdAt: NOW,
  expiresAt: NOW + 3_600_000,
  snapshot: { mode: 'paste' },
  ...changes
})
