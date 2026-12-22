import { describe, expect, it } from 'vitest'
import { OfferService } from '../../../../src/Modules/LAN/Application/OfferService'
import type { Connection } from '../../../../src/Modules/LAN/Application/Ports/Connection'
import { FRAME_LIMITS } from '../../../../src/Modules/LAN/Domain/Frame/frameLimits'
import { frameCrypto } from '../../../../src/Modules/LAN/Infrastructure/FrameCrypto/frameCrypto'
import { ANA, BEN, NOW, comparison, inboxOf, newKeys, newWorld, sharingOver, wire } from '../fakes'
import type { ConnectionHandlers } from '../../../../src/Modules/LAN/Application/Ports/ConnectionHandlers'

const own = newKeys()
const ana = newKeys()

interface Reached {
  // What the recipient does with what it is sent.
  answer: (body: Uint8Array, handlers: ConnectionHandlers, connection: Connection) => void
  readonly sentTo: string[]
}

function serviceWith(
  reached: Reached,
  kept = inboxOf()
): { offers: OfferService; world: ReturnType<typeof newWorld> } {
  const world = newWorld([{ fingerprint: ANA, label: 'Ana (work)', sign: ana.sign }])
  const offers = new OfferService({
    sharing: sharingOver(world, own),
    network: {
      endpointOf: (fingerprint): { address: string; port: number } | null =>
        fingerprint === ANA ? { address: '192.168.1.9', port: 5000 } : null,
      connect: ({ address }, handlers): Promise<Connection> => {
        const connection = wire(address)
        reached.sentTo.push(address)
        return Promise.resolve({
          ...connection,
          send: (_header, body): void => {
            reached.answer(body ?? new Uint8Array(0), handlers, connection)
          }
        })
      }
    },
    inbox: kept,
    crypto: frameCrypto,
    now: (): number => NOW
  })
  return { offers, world }
}

const signing =
  (isOk: boolean, reason?: string): Reached['answer'] =>
  (body, handlers, connection) => {
    const sig = frameCrypto.signAck(ana.priv, {
      kind: 'item',
      digest: frameCrypto.digestOf(body),
      isOk,
      reason
    })
    handlers.onFrame(
      { header: { type: 'item-ack', ok: isOk, ...(isOk ? {} : { reason }), sig }, body: null },
      connection
    )
  }
const recipient = (answer: Reached['answer'] = signing(true)): Reached => ({ answer, sentTo: [] })

describe('OfferService', () => {
  it.each([
    ['no one to send to', { fps: [], diff: comparison() }, 'bad-request'],
    ['nothing to send', { fps: [ANA] }, 'bad-request'],
    ['an entry that is not one', { fps: [ANA], diff: comparison({ name: '' }) }, 'bad-request'],
    ['an entry already over', { fps: [ANA], diff: comparison({ expiresAt: NOW }) }, 'bad-request'],
    [
      'an entry kept past a week',
      { fps: [ANA], diff: comparison({ expiresAt: NOW + 8 * 24 * 3_600_000 }) },
      'bad-request'
    ],
    ['a snippet it cannot check', { fps: [ANA], snippet: { name: 'n', content: 'c' } }, 'secret'],
    ['someone not trusted', { fps: [ANA, BEN], diff: comparison() }, 'unknown-recipient']
  ])('refuses %s, and dials no one', async (_name, request, fault) => {
    const dialled = recipient()
    expect(await serviceWith(dialled).offers.send(request)).toEqual({ ok: false, error: fault })
    expect(dialled.sentTo).toEqual([])
  })

  it('never sends a secret snippet', async () => {
    const dialled = recipient()
    const { offers, world } = serviceWith(dialled)
    world.secretIds.push('s1')
    const snippet = { id: 's1', name: 'Token', content: 'hunter2' }
    expect(await offers.send({ fps: [ANA], snippet })).toEqual({ ok: false, error: 'secret' })
    expect(dialled.sentTo).toEqual([])
  })

  it('reports who got it, by the name the user gave, once they signed for it', async () => {
    const dialled = recipient()
    const sent = await serviceWith(dialled).offers.send({ fps: [ANA], diff: comparison() })
    expect(sent).toEqual({ ok: true, value: { sent: ['Ana (work)'], failed: [] } })
    expect(dialled.sentTo).toEqual(['192.168.1.9'])
  })

  it('reports why it did not arrive', async () => {
    const refused = await serviceWith(recipient(signing(false, 'inbox-full'))).offers.send({
      fps: [ANA],
      diff: comparison()
    })
    expect(refused).toEqual({
      ok: true,
      value: { sent: [], failed: [{ name: 'Ana (work)', reason: 'inbox-full' }] }
    })
    const hungUp = recipient((_body, handlers, connection) => handlers.onClose?.(connection))
    expect(await serviceWith(hungUp).offers.send({ fps: [ANA], diff: comparison() })).toMatchObject(
      {
        value: { failed: [{ reason: 'closed' }] }
      }
    )
  })

  it('lists what waits, opens one once, and lets go of what no longer opens', async () => {
    const kept = inboxOf([
      { v: 1, id: 'offer-1', fromFp: ANA, receivedAt: NOW + 2, sealed: 'late' },
      { v: 1, id: 'offer-2', fromFp: ANA, receivedAt: NOW + 1, sealed: 'early' },
      { v: 1, id: 'offer-3', fromFp: ANA, receivedAt: NOW, sealed: 'broken' }
    ])
    const { offers, world } = serviceWith(recipient(), kept)
    world.sealedBy.set('late', { entry: comparison({ name: 'Late' }), signer: ANA })
    world.sealedBy.set('early', { entry: comparison({ name: 'Early' }), signer: ANA })
    expect((await offers.waiting()).map((offer) => offer.name)).toEqual(['Early', 'Late'])
    expect(kept.offers().map((offer) => offer.id)).toEqual(['offer-1', 'offer-2'])
    expect(await offers.open('offer-2')).toMatchObject({
      ok: true,
      value: { from: 'Ana (work)', fp: ANA }
    })
    expect(await offers.open('offer-2')).toEqual({ ok: false, error: 'gone' })
    offers.decline('offer-1')
    expect(kept.offers()).toEqual([])
  })

  it('forgets what one sender sent', () => {
    const kept = inboxOf([{ v: 1, id: 'offer-1', fromFp: ANA, receivedAt: NOW, sealed: 'x' }])
    serviceWith(recipient(), kept).offers.forgetFrom(ANA)
    expect(kept.offers()).toEqual([])
  })

  it('refuses what seals larger than a frame may carry, and dials no one', async () => {
    const dialled = recipient()
    const snapshot = { mode: 'paste', left: 'x'.repeat(FRAME_LIMITS.sealed) }
    const sent = await serviceWith(dialled).offers.send({
      fps: [ANA],
      diff: comparison({ snapshot })
    })
    expect(sent).toEqual({ ok: false, error: 'too-large' })
    expect(dialled.sentTo).toEqual([])
  })

  it('opens nothing it does not hold, and removes nothing for it', async () => {
    const held = inboxOf([{ v: 1, id: 'offer-1', fromFp: ANA, receivedAt: NOW, sealed: 'x' }])
    const removed: unknown[] = []
    const watched = {
      ...held,
      remove: (id: unknown, now: number): void => {
        removed.push(id)
        held.remove(id, now)
      }
    }
    expect(await serviceWith(recipient(), watched).offers.open('offer-9')).toEqual({
      ok: false,
      error: 'gone'
    })
    expect(removed).toEqual([])
  })

  it('lets go of what it holds but can no longer open, once asked to open it', async () => {
    const kept = inboxOf([{ v: 1, id: 'offer-1', fromFp: ANA, receivedAt: NOW, sealed: 'broken' }])
    expect(await serviceWith(recipient(), kept).offers.open('offer-1')).toEqual({
      ok: false,
      error: 'gone'
    })
    expect(kept.offers()).toEqual([])
  })
})
