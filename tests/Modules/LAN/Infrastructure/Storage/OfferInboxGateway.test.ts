import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OfferInboxGateway } from '../../../../../src/Modules/LAN/Infrastructure/Storage/OfferInboxGateway'
import { ANA, BEN, NOW } from '../../fakes'

let root = ''
const inbox = new OfferInboxGateway(() => join(root, 'lan-inbox'))
const arrival = (text: string, fromFp = ANA): Parameters<OfferInboxGateway['keep']>[0] => ({
  sealed: { text },
  fromFp,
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
      sealed: { text: 'one' }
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
