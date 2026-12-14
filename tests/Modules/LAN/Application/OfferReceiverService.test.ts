import { describe, expect, it } from 'vitest'
import { OfferReceiverService } from '../../../../src/Modules/LAN/Application/OfferReceiverService'
import { TrustedSendersService } from '../../../../src/Modules/LAN/Application/TrustedSendersService'
import type { OfferSummary } from '../../../../src/Modules/LAN/Domain/Offer/Offer'
import { RateLimit } from '../../../../src/Modules/LAN/Domain/Throttle/RateLimit'
import { frameCrypto } from '../../../../src/Modules/LAN/Infrastructure/FrameCrypto/frameCrypto'
import { ANA, NOW, comparison, inboxOf, newKeys, newWorld, sharingOver, wire } from '../fakes'

const own = newKeys()
const header = { type: 'item', fp: ANA }
const addressless = (): ReturnType<typeof wire> => ({ ...wire(), remote: undefined })
const bodyOf = (text: string): Buffer => Buffer.from(JSON.stringify(text))

async function receiverWith(limits = { sender: 10, remote: 30 }): Promise<{
  receiver: OfferReceiverService
  inbox: ReturnType<typeof inboxOf>
  told: OfferSummary[]
}> {
  const world = newWorld([{ fingerprint: ANA, label: 'Ana' }])
  world.sealedBy.set('genuine', { entry: comparison(), signer: ANA })
  world.sealedBy.set('again', { entry: comparison({ name: 'Again' }), signer: ANA })
  world.sealedBy.set('forged', { entry: comparison(), signer: 'cc'.repeat(16) })
  const sharing = sharingOver(world, own)
  const senders = new TrustedSendersService(sharing)
  await senders.refresh()
  const inbox = inboxOf()
  const told: OfferSummary[] = []
  const receiver = new OfferReceiverService({
    sharing,
    senders,
    inbox,
    crypto: frameCrypto,
    notify: (summary): void => {
      told.push(summary)
    },
    senderLimit: new RateLimit(limits.sender, 60_000),
    remoteLimit: new RateLimit(limits.remote, 60_000),
    now: (): number => NOW
  })
  return { receiver, inbox, told }
}

const isSignedFor = (body: Buffer, ack: Readonly<Record<string, unknown>>): boolean => {
  const reason = typeof ack['reason'] === 'string' ? ack['reason'] : undefined
  const acked = {
    kind: 'item',
    digest: frameCrypto.digestOf(body),
    isOk: ack['ok'] === true,
    reason
  }
  return frameCrypto.isAckValid(own.sign, acked, ack['sig'])
}

describe('OfferReceiverService', () => {
  it('drops a frame with no body, or from someone it does not trust, unanswered', async () => {
    const { receiver } = await receiverWith()
    const empty = wire()
    await receiver.receive({ header, body: null }, empty)
    const stranger = wire()
    await receiver.receive(
      { header: { type: 'item', fp: 'cc'.repeat(16) }, body: bodyOf('genuine') },
      stranger
    )
    expect([empty.seen.destroys, stranger.seen.destroys]).toEqual([1, 1])
    expect([...empty.sent, ...stranger.sent]).toEqual([])
  })

  it('keeps what a trusted sender sealed, signs for it, and tells of it', async () => {
    const { receiver, inbox, told } = await receiverWith()
    const connection = wire()
    await receiver.receive({ header, body: bodyOf('genuine') }, connection)
    await Promise.resolve()
    expect(connection.sent[0]).toMatchObject({ type: 'item-ack', ok: true })
    expect(isSignedFor(bodyOf('genuine'), connection.sent[0] ?? {})).toBe(true)
    expect(connection.seen.closes).toBe(1)
    expect(inbox.arrivals).toMatchObject([{ fromFp: ANA, now: NOW, expiresAt: NOW + 3_600_000 }])
    expect(told).toMatchObject([{ id: 'offer-1', name: 'Before/after', from: 'Ana', fp: ANA }])
  })

  it.each([
    ['bytes that are no item', Buffer.from('{ nope')],
    ['an item sealed by someone else', bodyOf('forged')],
    ['an item nobody sealed', bodyOf('unknown')]
  ])('signs a refusal of %s', async (_name, body) => {
    const { receiver, inbox } = await receiverWith()
    const connection = wire()
    await receiver.receive({ header, body }, connection)
    expect(connection.sent[0]).toMatchObject({ ok: false, reason: 'bad-item' })
    expect(isSignedFor(body, connection.sent[0] ?? {})).toBe(true)
    expect(inbox.arrivals).toEqual([])
  })

  // Charging a sender's allowance before the signature would let anyone silence them.
  it('counts only genuine items against a sender, and every frame against an address', async () => {
    const { receiver } = await receiverWith({ sender: 1, remote: 3 })
    const forged = wire('192.168.1.66')
    await receiver.receive({ header, body: bodyOf('forged') }, forged)
    await receiver.receive({ header, body: bodyOf('forged') }, forged)
    const genuine = wire('192.168.1.9')
    await receiver.receive({ header, body: bodyOf('genuine') }, genuine)
    expect(genuine.sent[0]).toMatchObject({ ok: true })
    const second = wire('192.168.1.9')
    await receiver.receive({ header, body: bodyOf('again') }, second)
    expect(second.sent[0]).toMatchObject({ ok: false, reason: 'rate-limited' })
    await receiver.receive({ header, body: bodyOf('forged') }, forged)
    const flooded = wire('192.168.1.66')
    await receiver.receive({ header, body: bodyOf('forged') }, flooded)
    expect([flooded.seen.destroys, flooded.sent]).toEqual([1, []])
  })

  it('counts frames from a connection whose address is gone under one shared allowance', async () => {
    const { receiver } = await receiverWith({ sender: 10, remote: 1 })
    const first = addressless()
    await receiver.receive({ header, body: bodyOf('genuine') }, first)
    const second = addressless()
    await receiver.receive({ header, body: bodyOf('again') }, second)
    expect(first.sent[0]).toMatchObject({ ok: true })
    expect([second.seen.destroys, second.sent]).toEqual([1, []])
  })
})
