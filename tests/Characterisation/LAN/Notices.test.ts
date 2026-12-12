import { createPublicKey, verify } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  REVOKE_TTL_MS,
  digestOf,
  isAckValid,
  keepPending,
  newIdentity,
  pendingAt,
  revokerOf,
  signedAck,
  signedRevoke,
  takePending
} from './rulesSubject'

const ana = newIdentity()
const mallory = newIdentity()
const ANA = 'aa'.repeat(16)
const BEN = 'bb'.repeat(16)
const CAT = 'cc'.repeat(16)
const NOW = 1_700_000_000_000
const acked = { kind: 'item', digest: digestOf(Buffer.from('sealed bytes')), isOk: true }

// Signed by the recipient over what it received, so only the real key holder can claim delivery.
describe('an acknowledgement', () => {
  it('holds against the key it was signed with', () => {
    expect(isAckValid(ana.pub.sign, acked, signedAck(ana.priv, acked))).toBe(true)
    const refused = { ...acked, isOk: false, reason: 'inbox-full' }
    expect(isAckValid(ana.pub.sign, refused, signedAck(ana.priv, refused))).toBe(true)
  })

  it('does not hold when anyone else signed it', () => {
    expect(isAckValid(ana.pub.sign, acked, signedAck(mallory.priv, acked))).toBe(false)
  })

  it.each([
    ['other bytes', { digest: digestOf(Buffer.from('x')) }],
    ['another verdict', { isOk: false }],
    ['another kind of frame', { kind: 'revoke' }],
    ['another reason', { reason: 'rate-limited' }]
  ])('does not hold for %s', (_name, change) => {
    expect(isAckValid(ana.pub.sign, { ...acked, ...change }, signedAck(ana.priv, acked))).toBe(
      false
    )
  })

  it.each([[undefined], [null], [7], [''], ['not base64 at all'], [{}]])(
    'does not hold with a signature of %j',
    (signature) => {
      expect(isAckValid(ana.pub.sign, acked, signature)).toBe(false)
    }
  )

  it.each([[undefined], [null], [''], ['not a key']])(
    'does not hold against a key of %j',
    (key) => {
      expect(isAckValid(key, acked, signedAck(ana.priv, acked))).toBe(false)
    }
  )

  it('reads no reason as an empty one, and digests bytes as base64 SHA-256', () => {
    const blank = { ...acked, reason: '' }
    expect(isAckValid(ana.pub.sign, blank, signedAck(ana.priv, acked))).toBe(true)
    expect(digestOf(Buffer.from('abc'))).toBe('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=')
  })
})

const isSignedOver = (text: string, signature: string): boolean =>
  verify(null, Buffer.from(text), createPublicKey(ana.pub.sign), Buffer.from(signature, 'base64'))

// What is signed is fixed text: another version of the app must read it the same.
describe('what is signed, byte for byte', () => {
  it('is the kind, the digest, the verdict and the reason of an acknowledgement', () => {
    const { digest } = acked
    expect(isSignedOver(`diffbro-ack/1|item|${digest}|1|`, signedAck(ana.priv, acked))).toBe(true)
    const refused = { ...acked, isOk: false, reason: 'inbox-full' }
    const refusal = signedAck(ana.priv, refused)
    expect(isSignedOver(`diffbro-ack/1|item|${digest}|0|inbox-full`, refusal)).toBe(true)
  })

  it('is who a notice is from, who it is for, and when', () => {
    const signed = signedRevoke({ priv: ana.priv, fp: ANA, recipient: BEN, when: NOW })
    expect(isSignedOver(`diffbro-revoke/1|${ANA}|${BEN}|${String(NOW)}`, signed.sig)).toBe(true)
  })
})

const trustedKeys = (changes: object = {}): Parameters<typeof revokerOf>[1]['trusted'] => [
  { fingerprint: ANA, label: 'Ana (work)', sign: ana.pub.sign, addedAt: NOW - 1000, ...changes }
]
const notice = (changes: object = {}): ReturnType<typeof signedRevoke> =>
  signedRevoke({ priv: ana.priv, fp: ANA, recipient: BEN, when: NOW, ...changes })
const known = (changes: object = {}): Parameters<typeof revokerOf>[1] => ({
  trusted: trustedKeys(),
  me: BEN,
  now: NOW,
  ...changes
})

describe('a notice that someone stopped sharing', () => {
  it('names who sent it, by the name the user gave them', () => {
    expect(notice()).toMatchObject({ type: 'revoke', fp: ANA, at: NOW })
    expect(Object.keys(notice()).toSorted()).toEqual(['at', 'fp', 'sig', 'type'])
    expect(revokerOf(notice(), known())).toEqual({ fp: ANA, name: 'Ana (work)' })
  })

  it.each([
    ['from someone not trusted', { trusted: [] }],
    ['from someone whose signing key is not kept', { trusted: trustedKeys({ sign: undefined }) }],
    ['signed by another key', { trusted: trustedKeys({ sign: mallory.pub.sign }) }],
    ['meant for someone else', { me: CAT }],
    ['from a key that is no key', { trusted: trustedKeys({ sign: 'nope' }) }]
  ])('is ignored when it is %s', (_name, change) => {
    expect(revokerOf(notice(), known(change))).toBeNull()
  })

  it('is ignored once any of it was changed', () => {
    expect(revokerOf({ ...notice(), at: NOW + 1 }, known())).toBeNull()
    expect(revokerOf({ ...notice(), fp: CAT }, known())).toBeNull()
    expect(revokerOf({ ...notice(), sig: 'AAAA' }, known())).toBeNull()
    expect(revokerOf({ ...notice(), sig: 7 }, known())).toBeNull()
  })

  it('is taken up to five minutes ahead of this clock, and up to a week old', () => {
    const fiveMinutes = 5 * 60 * 1000
    expect(revokerOf(notice({ when: NOW + fiveMinutes }), known())).not.toBeNull()
    expect(revokerOf(notice({ when: NOW + fiveMinutes + 1 }), known())).toBeNull()
    const aged = known({ trusted: trustedKeys({ addedAt: 0 }) })
    expect(revokerOf(notice({ when: NOW - REVOKE_TTL_MS }), aged)).not.toBeNull()
    expect(revokerOf(notice({ when: NOW - REVOKE_TTL_MS - 1 }), aged)).toBeNull()
    expect(REVOKE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000)
  })

  // An old notice replayed after they were added back must not undo the new trust.
  it('is ignored when it is older than the trust it would end', () => {
    expect(revokerOf(notice(), known({ trusted: trustedKeys({ addedAt: NOW + 1 }) }))).toBeNull()
    expect(revokerOf(notice(), known({ trusted: trustedKeys({ addedAt: NOW }) }))).not.toBeNull()
    expect(
      revokerOf(notice(), known({ trusted: trustedKeys({ addedAt: String(NOW + 1) }) }))
    ).toBeNull()
    expect(revokerOf(notice(), known({ trusted: trustedKeys({ addedAt: 'nope' }) }))).not.toBeNull()
    expect(
      revokerOf(notice(), known({ trusted: trustedKeys({ addedAt: undefined }) }))
    ).not.toBeNull()
  })
})

let root = ''
let file = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-lan-notices-'))
  file = join(root, 'lan-notices.json')
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('notices that could not be delivered', () => {
  it('are none when there is no file, or one that does not parse', () => {
    expect(pendingAt(file, NOW)).toEqual({})
    writeFileSync(file, '{ nope')
    expect(pendingAt(file, NOW)).toEqual({})
    writeFileSync(file, 'null')
    expect(pendingAt(file, NOW)).toEqual({})
    expect(takePending(file, BEN, NOW)).toBeNull()
  })

  it('are kept by who they are for, one each, readable only by their owner', () => {
    keepPending(file, BEN, { at: NOW, sig: 'first' }, NOW)
    keepPending(file, CAT, { at: NOW, sig: 'other' }, NOW)
    keepPending(file, BEN, { at: NOW, sig: 'second' }, NOW)
    expect(pendingAt(file, NOW)).toEqual({
      [BEN]: { at: NOW, sig: 'second' },
      [CAT]: { at: NOW, sig: 'other' }
    })
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600)
  })

  it('are taken once', () => {
    keepPending(file, BEN, { at: NOW, sig: 'first' }, NOW)
    keepPending(file, CAT, { at: NOW, sig: 'other' }, NOW)
    expect(takePending(file, BEN, NOW)).toEqual({ at: NOW, sig: 'first' })
    expect(takePending(file, BEN, NOW)).toBeNull()
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ [CAT]: { at: NOW, sig: 'other' } })
  })

  it('are dropped after a week, and when they are not notices at all', () => {
    keepPending(file, BEN, { at: NOW, sig: 'old' }, NOW)
    expect(pendingAt(file, NOW + REVOKE_TTL_MS)).toHaveProperty(BEN)
    expect(pendingAt(file, NOW + REVOKE_TTL_MS + 1)).toEqual({})
    expect(takePending(file, BEN, NOW + REVOKE_TTL_MS + 1)).toBeNull()
    writeFileSync(file, JSON.stringify({ [BEN]: null, [CAT]: 0 }))
    expect(pendingAt(file, NOW)).toEqual({})
  })
})
