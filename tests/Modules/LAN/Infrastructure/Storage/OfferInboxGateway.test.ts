import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OfferInboxGateway } from '../../../../../src/Modules/LAN/Infrastructure/Storage/OfferInboxGateway'
import { ANA, BEN, NOW } from '../../fakes'

let root = ''
const inbox = new OfferInboxGateway(() => join(root, 'lan-inbox'))
const arrival = (text: string, fromFp = ANA): Parameters<OfferInboxGateway['keep']>[0] => ({
  sealed: { ciphertext: base64(text) },
  fromFp,
  now: NOW,
  expiresAt: NOW + 1000
})
const MEBI = 1024 * 1024
const WEEK_MS = 7 * 24 * 3600 * 1000
const base64 = (text: string): string => Buffer.from(text).toString('base64')
const arrivalOf = (sealed: unknown): Parameters<OfferInboxGateway['keep']>[0] => ({
  sealed,
  fromFp: ANA,
  now: NOW,
  expiresAt: NOW + 1000
})
const idOf = (kept: ReturnType<OfferInboxGateway['keep']>): string => ('id' in kept ? kept.id : '')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-lan-inbox-gateway-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('OfferInboxGateway', () => {
  it('keeps what arrived under an id that is no path, and reads it back', () => {
    const id = idOf(inbox.keep(arrival('one')))
    expect(inbox.isOfferId(id)).toBe(true)
    expect(inbox.isOfferId(`../${id}`)).toBe(false)
    expect(inbox.offerAt(id)).toEqual({
      v: 1,
      id,
      fromFp: ANA,
      receivedAt: NOW,
      sealed: { ciphertext: base64('one') }
    })
    expect(inbox.offerAt('../lan')).toBeNull()
    expect(inbox.offers()).toHaveLength(1)
  })

  // A replay must not come back as a new offer.
  it('refuses what it holds or has let go of, until that would have expired', () => {
    const id = idOf(inbox.keep(arrival('one')))
    expect(inbox.keep(arrival('one', BEN))).toEqual({ refusal: 'duplicate' })
    inbox.remove(id, NOW)
    expect(inbox.offers()).toEqual([])
    expect(inbox.keep({ ...arrival('one'), now: NOW + 999 })).toEqual({ refusal: 'duplicate' })
    expect(inbox.keep({ ...arrival('one'), now: NOW + 1000 })).toHaveProperty('id')
  })

  it('knows a share again by its authenticated bytes, whatever its outer fields say', () => {
    const sealed = {
      format: 'diffbro-share/4',
      to: [ANA, BEN],
      epk: 'pem',
      keys: [{ to: ANA }, { to: BEN }],
      iv: base64('nonce'),
      tag: base64('tag'),
      ciphertext: base64('ciphertext')
    }
    expect(inbox.keep(arrivalOf(sealed))).toHaveProperty('id')
    expect(inbox.keep(arrivalOf({ ...sealed, padding: 1 }))).toEqual({ refusal: 'duplicate' })
    expect(inbox.keep(arrivalOf({ ...sealed, to: [BEN, ANA] }))).toEqual({ refusal: 'duplicate' })
    expect(inbox.keep(arrivalOf({ ...sealed, keys: [{ to: BEN }, { to: ANA }] }))).toEqual({
      refusal: 'duplicate'
    })
  })

  it('holds no more than sixty-four mebibytes from one sender, however few items that is', () => {
    const keepSized = (
      text: string,
      bytes: number,
      fromFp = ANA
    ): ReturnType<OfferInboxGateway['keep']> => inbox.keep({ ...arrival(text, fromFp), bytes })
    const kept = keepSized('one', 25 * MEBI)
    keepSized('two', 25 * MEBI)
    expect(keepSized('three', 14 * MEBI + 1)).toEqual({ refusal: 'sender-full' })
    expect(keepSized('three', 14 * MEBI)).toHaveProperty('id')
    expect(keepSized('four', 1)).toEqual({ refusal: 'sender-full' })
    expect(keepSized('theirs', 25 * MEBI, BEN)).toHaveProperty('id')
    inbox.remove(idOf(kept), NOW)
    expect(keepSized('five', 25 * MEBI)).toHaveProperty('id')
  })

  it('counts an item kept before sizes were written down as no bytes at all', () => {
    const old = idOf(inbox.keep({ ...arrival('old'), bytes: 64 * MEBI }))
    const meta = join(root, 'lan-inbox', `${old}.meta.json`)
    writeFileSync(meta, JSON.stringify({ fromFp: ANA, digest: 'old', expiresAt: NOW + 1000 }))
    expect(inbox.keep({ ...arrival('new'), bytes: 64 * MEBI })).toHaveProperty('id')
  })

  // The expiry is the sender's own claim: a replay stays refused a week at most.
  it.each([
    ['ten years away', NOW + 3650 * 24 * 3600 * 1000],
    ['no time at all', Number.POSITIVE_INFINITY],
    ['not a number', Number.NaN]
  ])('remembers an item it let go of for a week, when its expiry is %s', (_what, expiresAt) => {
    const claimed = { ...arrival('one'), expiresAt }
    inbox.remove(idOf(inbox.keep(claimed)), NOW)
    expect(inbox.keep({ ...claimed, now: NOW + WEEK_MS - 1 })).toEqual({ refusal: 'duplicate' })
    expect(inbox.keep({ ...claimed, now: NOW + WEEK_MS })).toHaveProperty('id')
  })

  it('forgets everything one sender sent, and nothing anyone else did', () => {
    inbox.keep(arrival('one'))
    inbox.keep(arrival('two'))
    const kept = idOf(inbox.keep(arrival('three', BEN)))
    inbox.removeFrom(ANA, NOW)
    expect(inbox.offers().map((offer) => offer.id)).toEqual([kept])
  })

  it('lets go of an item whose own record is lost, and remembers nothing of it', () => {
    const id = idOf(inbox.keep(arrival('one')))
    rmSync(join(root, 'lan-inbox', `${id}.meta.json`))
    inbox.remove(id, NOW)
    expect(inbox.offers()).toEqual([])
    expect(inbox.keep(arrival('one'))).toHaveProperty('id')
  })
})
