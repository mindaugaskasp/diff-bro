import { describe, expect, it } from 'vitest'
import type { Connection } from '../../../../src/Modules/LAN/Application/Ports/Connection'
import { RevokeService } from '../../../../src/Modules/LAN/Application/RevokeService'
import type { Header } from '../../../../src/Modules/LAN/Domain/Frame/Header'
import { frameCrypto } from '../../../../src/Modules/LAN/Infrastructure/FrameCrypto/frameCrypto'
import { ANA, NOW, SELF, newKeys, newWorld, sharingOver, wire } from '../fakes'
import type { ConnectionHandlers } from '../../../../src/Modules/LAN/Application/Ports/ConnectionHandlers'

const own = newKeys()
const ana = newKeys()

type Fields = Readonly<Record<string, unknown>>

interface Seen {
  readonly dialled: Header[]
  readonly kept: Map<string, Fields>
  readonly forgotten: string[]
  readonly told: [string, unknown][]
  trustChanges: number
  // Whether Ana is on the network, and what answers there.
  isOnline: boolean
  answer: (header: Header) => Header | null
}

const signedFor =
  (signer: { priv: { sign: string } }) =>
  (header: Header): Header => {
    const digest = frameCrypto.digestOfText(String(header['sig']))
    return {
      type: 'revoke-ack',
      sig: frameCrypto.signAck(signer.priv, { kind: 'revoke', digest, isOk: true })
    }
  }

function serviceWith(changes: Partial<Seen> = {}): {
  revoke: RevokeService
  seen: Seen
  world: ReturnType<typeof newWorld>
} {
  const world = newWorld([
    { fingerprint: ANA, label: 'Ana (work)', sign: ana.sign, addedAt: NOW - 1 }
  ])
  const seen: Seen = {
    dialled: [],
    kept: new Map(),
    forgotten: [],
    told: [],
    trustChanges: 0,
    isOnline: true,
    answer: signedFor(ana),
    ...changes
  }
  const revoke = new RevokeService({
    sharing: sharingOver(world, own),
    network: {
      endpointOf: (): { address: string; port: number } | null =>
        seen.isOnline ? { address: '192.168.1.9', port: 5000 } : null,
      connect: (_endpoint, handlers: ConnectionHandlers): Promise<Connection> => {
        const connection = wire()
        return Promise.resolve({
          ...connection,
          send: (header): void => {
            seen.dialled.push(header)
            const answer = seen.answer(header)
            if (answer) handlers.onFrame({ header: answer, body: null }, connection)
            else handlers.onClose?.(connection)
          }
        })
      }
    },
    pending: {
      keep: (recipient, notice): void => {
        seen.kept.set(recipient, notice)
      },
      take: (recipient): Fields | null => {
        const notice = seen.kept.get(recipient) ?? null
        seen.kept.delete(recipient)
        return notice
      }
    },
    crypto: frameCrypto,
    forgetOffersFrom: (fingerprint): void => {
      seen.forgotten.push(fingerprint)
    },
    onTrustChanged: (): void => {
      seen.trustChanges += 1
    },
    tellWindows: (channel, told): void => {
      seen.told.push([channel, told])
    },
    now: (): number => NOW
  })
  return { revoke, seen, world }
}

describe('RevokeService', () => {
  it('refuses to stop sharing with someone who is not trusted', async () => {
    const { revoke, seen } = serviceWith()
    expect(await revoke.stopSharing(SELF)).toEqual({ ok: false, error: 'unknown-recipient' })
    expect(seen.dialled).toEqual([])
  })

  it('ends the trust, forgets what they sent, and tells them without the key it checks by', async () => {
    const { revoke, seen, world } = serviceWith()
    expect(await revoke.stopSharing(ANA)).toEqual({ ok: true, value: { name: 'Ana (work)' } })
    expect(world.trusted).toEqual([])
    expect(seen.forgotten).toEqual([ANA])
    expect(Object.keys(seen.dialled[0] ?? {}).toSorted()).toEqual(['at', 'fp', 'sig', 'type'])
    expect(seen.kept.size).toBe(0)
    expect(seen.trustChanges).toBe(1)
    expect(seen.told).toEqual([['lan:itemsChanged', null]])
  })

  it.each([
    ['they are not on the network', { isOnline: false }],
    ['someone else signs the answer', { answer: signedFor(own) }],
    ['they hang up', { answer: (): null => null }]
  ])('keeps the notice, with the key to check its answer by, when %s', async (_name, changes) => {
    const { revoke, seen } = serviceWith(changes)
    await revoke.stopSharing(ANA)
    expect(seen.kept.get(ANA)).toMatchObject({ type: 'revoke', fp: SELF, signKey: ana.sign })
  })

  it('sends a kept notice again when its recipient is seen, until they sign for it', async () => {
    const { revoke, seen } = serviceWith({ isOnline: false })
    await revoke.stopSharing(ANA)
    await revoke.redeliver(ANA)
    expect(seen.kept.has(ANA)).toBe(true)
    seen.isOnline = true
    await revoke.redeliver(ANA)
    expect(seen.kept.has(ANA)).toBe(false)
    expect(seen.dialled).toHaveLength(1)
    await revoke.redeliver(ANA)
    expect(seen.dialled).toHaveLength(1)
  })

  it('signs for a notice from someone trusted and tells every window, and no other', async () => {
    const { revoke, seen } = serviceWith()
    const notice = frameCrypto.signRevoke({ priv: ana.priv, fp: ANA, recipient: SELF, when: NOW })
    const connection = wire()
    await revoke.receive({ header: { ...notice, type: 'revoke' }, body: null }, connection)
    expect(seen.told).toEqual([['lan:revoked', { fp: ANA, name: 'Ana (work)' }]])
    const digest = frameCrypto.digestOfText(String(notice['sig']))
    const acked = { kind: 'revoke', digest, isOk: true }
    expect(frameCrypto.isAckValid(own.sign, acked, connection.sent[0]?.['sig'])).toBe(true)
    const changed = wire()
    await revoke.receive(
      { header: { ...notice, type: 'revoke', at: NOW + 1 }, body: null },
      changed
    )
    expect([changed.sent, changed.seen.closes]).toEqual([[], 1])
    expect(seen.told).toHaveLength(1)
  })
})
