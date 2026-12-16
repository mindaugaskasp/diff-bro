import { describe, expect, it } from 'vitest'
import {
  MAX_TTL_MS,
  SHARE_FORMAT,
  type SealedFile,
  audienceOf,
  fingerprintOf,
  isShareShaped,
  newIdentity,
  openedBy,
  openedByAny,
  sealedFor,
  shareFilename,
  trustedOf,
  ttlRefusal
} from './sealingSubject'
import { flippedBit, innerOf, resealedFile } from './wire'

const NOW = 1_765_400_000_000
const HOUR_MS = 3_600_000
const WEEK_MS = 7 * 24 * HOUR_MS
const SKEW_MS = 5 * 60 * 1000

const alice = newIdentity()
const bob = newIdentity()
const carol = newIdentity()
const mallory = newIdentity()
const aliceKey = trustedOf(alice, 'Alice')
const bobKey = trustedOf(bob, 'Bob')
const carolKey = trustedOf(carol, 'Carol')
const malloryKey = trustedOf(mallory, 'Mallory')
const bobFp = bob.pub.fingerprint
const carolFp = carol.pub.fingerprint

const entry = {
  name: 'release notes',
  createdAt: NOW - HOUR_MS,
  expiresAt: NOW + HOUR_MS,
  snapshot: { mode: 'paste', pasteLeft: 'secret left', pasteRight: 'secret right' },
  tags: ['release']
}
const forBob = sealedFor(entry, alice, bobKey)
const forBoth = sealedFor(entry, alice, [bobKey, carolKey])
const TAMPERED = { refusal: 'tampered' }

describe('the audience is bound into the signature', () => {
  it('refuses a signed diff that one recipient sealed again for someone else', () => {
    const inner = innerOf(forBob, bob, audienceOf([bobFp]))
    const forged = resealedFile(inner, [carolKey], audienceOf([carolFp]))
    expect(openedBy(forged, carol, [aliceKey], NOW)).toEqual({
      refusal: 'bad-signature',
      from: 'Alice'
    })
  })

  it('refuses it sealed again for a wider audience that still includes the first', () => {
    const inner = innerOf(forBob, bob, audienceOf([bobFp]))
    const audience = audienceOf([bobFp, carolFp])
    const forged = resealedFile(inner, [bobKey, carolKey], audience)
    expect(openedBy(forged, carol, [aliceKey], NOW).refusal).toBe('bad-signature')
    expect(openedBy(forged, bob, [aliceKey], NOW).refusal).toBe('bad-signature')
  })

  it('opens the same envelope sealed again for exactly the audience it was signed for', () => {
    const inner = innerOf(forBob, bob, audienceOf([bobFp]))
    const again = resealedFile(inner, [bobKey], audienceOf([bobFp]))
    expect(openedBy(again, bob, [aliceKey], NOW).entry).toEqual(entry)
  })

  it('refuses a signature made by a key the reader trusts under another name', () => {
    const inner = innerOf(forBob, bob, audienceOf([bobFp]))
    const claimed = { ...inner, signer: mallory.pub.fingerprint }
    const forged = resealedFile(claimed, [bobKey], audienceOf([bobFp]))
    const answer = openedBy(forged, bob, [aliceKey, malloryKey], NOW)
    expect(answer).toEqual({ refusal: 'bad-signature', from: 'Mallory' })
  })

  it('refuses a payload changed under the signature, tags included', () => {
    const inner = innerOf(forBob, bob, audienceOf([bobFp]))
    const changed = { ...entry, tags: ['release', 'approved'] }
    const payload = Buffer.from(JSON.stringify(changed)).toString('base64')
    const forged = resealedFile({ ...inner, payload }, [bobKey], audienceOf([bobFp]))
    expect(openedBy(forged, bob, [aliceKey], NOW).refusal).toBe('bad-signature')
  })
})

describe('the audience is bound into the sealed content', () => {
  it('refuses a file with a recipient added to its list', () => {
    const edited = { ...forBob, to: [...forBob.to, carolFp] }
    expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it('refuses a file with a recipient taken off its list', () => {
    const edited = { ...forBoth, to: [bobFp] }
    expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it('refuses a file whose list names another in a recipient’s place', () => {
    const edited = {
      ...forBoth,
      to: forBoth.to.map((listed) => (listed === carolFp ? mallory.pub.fingerprint : listed))
    }
    expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it('opens a file whose list is only put in another order: the set is the same', () => {
    const edited = { ...forBoth, to: forBoth.to.toReversed() }
    expect(openedBy(edited, bob, [aliceKey], NOW).entry).toEqual(entry)
    expect(
      openedBy({ ...forBoth, to: [...forBoth.to, bobFp] }, bob, [aliceKey], NOW).entry
    ).toEqual(entry)
  })

  it.each(['ciphertext', 'iv', 'tag'] as const)(
    'refuses a file with one bit of its %s flipped',
    (field) => {
      const edited = { ...forBob, [field]: flippedBit(forBob[field]) }
      expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
    }
  )

  it('refuses a file carrying another file’s content under its own keys', () => {
    const other = sealedFor({ ...entry, name: 'other' }, alice, bobKey)
    const content = { iv: other.iv, tag: other.tag, ciphertext: other.ciphertext }
    expect(openedBy({ ...forBob, ...content }, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it('refuses a file whose ephemeral key was swapped', () => {
    const other = sealedFor(entry, alice, bobKey)
    expect(openedBy({ ...forBob, epk: other.epk }, bob, [aliceKey], NOW)).toEqual(TAMPERED)
    expect(openedBy({ ...forBob, epk: 'not a key' }, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })
})

describe('each wrapped key is bound to its one recipient', () => {
  const [first, second] = forBoth.keys
  const wrappedTo = (fingerprint: string): SealedFile['keys'][number] | undefined =>
    forBoth.keys.find((wrapped) => wrapped.to === fingerprint)

  it('refuses a wrapped key lifted from another recipient’s entry', () => {
    const lifted = { ...wrappedTo(carolFp), to: bobFp }
    const edited = { ...forBoth, keys: [lifted, wrappedTo(carolFp)] }
    expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it('refuses a wrapped key from another file sealed for the same recipient', () => {
    const other = sealedFor(entry, alice, bobKey)
    expect(openedBy({ ...forBob, keys: other.keys }, bob, [aliceKey], NOW)).toEqual(TAMPERED)
  })

  it.each(['salt', 'iv', 'tag', 'key'] as const)(
    'refuses a wrapped key with its %s changed',
    (field) => {
      const mine = forBob.keys[0]
      const edited = { ...forBob, keys: [{ ...mine, [field]: flippedBit(mine?.[field] ?? '') }] }
      expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual(TAMPERED)
    }
  )

  it('wraps the one content key apart for each recipient', () => {
    expect(forBoth.keys).toHaveLength(2)
    expect(first?.key).not.toBe(second?.key)
    expect(first?.salt).not.toBe(second?.salt)
    expect(openedBy(forBoth, bob, [aliceKey], NOW).entry).toEqual(entry)
    expect(openedBy(forBoth, carol, [aliceKey], NOW).entry).toEqual(entry)
  })
})

describe('the recipient list never travels unbound', () => {
  it.each([
    ['no list', { to: undefined }],
    ['an empty list', { to: [] }],
    ['a single fingerprint, not a list', { to: bobFp }],
    ['a list holding what is not text', { to: [bobFp, 7] }],
    ['no wrapped keys', { keys: [] }],
    ['wrapped keys that are not a list', { keys: 'keys' }],
    ['no ephemeral key', { epk: '' }],
    ['no nonce', { iv: '' }],
    ['no tag', { tag: undefined }],
    ['no ciphertext', { ciphertext: null }],
    ['an older format', { format: 'diffbro-share/3' }],
    ['a newer format', { format: 'diffbro-share/5' }],
    ['no format', { format: undefined }]
  ])('refuses a file with %s as no share file at all', (_what, change) => {
    const edited = { ...forBob, ...change }
    expect(isShareShaped(edited)).toBe(false)
    expect(openedBy(edited, bob, [aliceKey], NOW)).toEqual({ refusal: 'not-a-share-file' })
  })

  it.each([null, undefined, 'text', 7, [], {}])('refuses %j as no share file at all', (file) => {
    expect(isShareShaped(file)).toBe(false)
    expect(openedBy(file, bob, [aliceKey], NOW)).toEqual({ refusal: 'not-a-share-file' })
  })

  it('refuses a reader the list does not name, wrapped key or not', () => {
    expect(openedBy(forBob, carol, [aliceKey], NOW)).toEqual({ refusal: 'not-for-you' })
    const unlisted = { ...forBoth, to: [carolFp] }
    expect(openedBy(unlisted, bob, [aliceKey], NOW)).toEqual({ refusal: 'not-for-you' })
    const unwrapped = { ...forBoth, keys: forBoth.keys.filter((wrapped) => wrapped.to !== bobFp) }
    expect(openedBy(unwrapped, bob, [aliceKey], NOW)).toEqual({ refusal: 'not-for-you' })
  })

  it('takes no notice of a wrapped key that is not a record', () => {
    const edited = { ...forBob, keys: [null, ...forBob.keys] }
    expect(openedBy(edited, bob, [aliceKey], NOW).entry).toEqual(entry)
  })
})

describe('a retired key only ever opens', () => {
  const retired = newIdentity()
  const toRetired = sealedFor(entry, alice, trustedOf(retired, 'Bob, before'))

  it('opens a diff sealed to a key since replaced, after trying the current one', () => {
    expect(openedBy(toRetired, bob, [aliceKey], NOW)).toEqual({ refusal: 'not-for-you' })
    expect(openedByAny(toRetired, [bob, retired], [aliceKey], NOW)).toEqual({
      entry,
      from: 'Alice',
      signer: alice.pub.fingerprint
    })
  })

  it('opens with the current key when that is the one addressed', () => {
    expect(openedByAny(forBob, [bob, retired], [aliceKey], NOW).entry).toEqual(entry)
  })

  it('gives a real verdict on the file at once, and does not try the next key', () => {
    const edited = { ...toRetired, ciphertext: flippedBit(toRetired.ciphertext) }
    expect(openedByAny(edited, [retired, bob], [aliceKey], NOW)).toEqual(TAMPERED)
    expect(openedByAny(toRetired, [retired, bob], [], NOW)).toEqual({
      refusal: 'unknown-signer',
      signer: alice.pub.fingerprint
    })
  })

  it.each([[[]], [null], [[carol, mallory]]])(
    'says not for you when no key held is addressed',
    (identities) => {
      expect(openedByAny(forBob, identities, [aliceKey], NOW)).toEqual({ refusal: 'not-for-you' })
    }
  )
})

const lasting = (createdAt: number, expiresAt: number): object => ({
  ...entry,
  createdAt,
  expiresAt
})

describe('a sealed diff cannot outlive a week, at either end', () => {
  it('holds the ceiling at seven days', () => {
    expect(MAX_TTL_MS).toBe(WEEK_MS)
  })

  it.each([
    ['an hour', NOW, NOW + HOUR_MS],
    ['a week to the millisecond', NOW, NOW + WEEK_MS],
    ['a week, made five minutes ago by the sender’s clock', NOW - SKEW_MS, NOW - SKEW_MS + WEEK_MS],
    [
      'a week, dated five minutes ahead by the sender’s clock',
      NOW + SKEW_MS,
      NOW + SKEW_MS + WEEK_MS
    ]
  ])('accepts a diff lasting %s', (_what, createdAt, expiresAt) => {
    expect(ttlRefusal(lasting(createdAt, expiresAt), NOW)).toBeNull()
  })

  it.each([
    ['that has expired', lasting(NOW - 2 * HOUR_MS, NOW - 1), 'expired'],
    ['that expires this instant', lasting(NOW - HOUR_MS, NOW), 'expired'],
    ['lasting a millisecond over a week', lasting(NOW, NOW + WEEK_MS + 1), 'invalid-ttl'],
    [
      'dated ahead, so its week would end beyond a week from now',
      lasting(NOW + SKEW_MS + 1, NOW + SKEW_MS + 1 + WEEK_MS),
      'invalid-ttl'
    ],
    ['dated a year ahead', lasting(NOW + 52 * WEEK_MS, NOW + 52 * WEEK_MS + HOUR_MS), 'invalid-ttl']
  ])('refuses a diff %s', (_what, dated, refusal) => {
    expect(ttlRefusal(dated, NOW)).toBe(refusal)
  })

  it.each([
    [{ createdAt: NOW }],
    [{ expiresAt: NOW + HOUR_MS }],
    [{ createdAt: String(NOW), expiresAt: NOW + HOUR_MS }],
    [{ createdAt: NOW, expiresAt: null }],
    [{ createdAt: NOW, expiresAt: Number.POSITIVE_INFINITY }],
    [{ createdAt: Number.NaN, expiresAt: NOW + HOUR_MS }],
    [{}],
    [null],
    [undefined]
  ])('refuses %j, which has no two times', (timeless) => {
    expect(ttlRefusal(timeless, NOW)).toBe('invalid-ttl')
  })

  it('refuses at the opening end what a sender signed regardless, naming the sender', () => {
    const expired = sealedFor(lasting(NOW - 2 * HOUR_MS, NOW - 1), alice, bobKey)
    const tooLong = sealedFor(lasting(NOW, NOW + WEEK_MS + 1), alice, bobKey)
    const timeless = sealedFor({ name: 'no times' }, alice, bobKey)
    expect(openedBy(expired, bob, [aliceKey], NOW)).toEqual({ refusal: 'expired', from: 'Alice' })
    expect(openedBy(tooLong, bob, [aliceKey], NOW)).toEqual({
      refusal: 'invalid-ttl',
      from: 'Alice'
    })
    expect(openedBy(timeless, bob, [aliceKey], NOW)).toEqual({
      refusal: 'invalid-ttl',
      from: 'Alice'
    })
  })

  it('opens a week-long diff until the moment it ends', () => {
    const weekLong = sealedFor(lasting(NOW, NOW + WEEK_MS), alice, bobKey)
    expect(openedBy(weekLong, bob, [aliceKey], NOW + WEEK_MS - 1).entry).toMatchObject({
      name: 'release notes',
      expiresAt: NOW + WEEK_MS
    })
    expect(openedBy(weekLong, bob, [aliceKey], NOW + WEEK_MS).refusal).toBe('expired')
  })
})

describe('who signed it', () => {
  it('refuses a signer the reader does not trust, and says which key it was', () => {
    expect(openedBy(forBob, bob, [], NOW)).toEqual({
      refusal: 'unknown-signer',
      signer: alice.pub.fingerprint
    })
    expect(openedBy(forBob, bob, [carolKey, malloryKey], NOW).refusal).toBe('unknown-signer')
  })

  it('refuses a signer whose key in the trust store is another’s', () => {
    const swapped = { ...aliceKey, sign: mallory.pub.sign }
    expect(openedBy(forBob, bob, [swapped], NOW)).toEqual({
      refusal: 'bad-trusted-key',
      from: 'Alice'
    })
  })

  it.each(['not a key', '', undefined, 7])(
    'answers, and does not throw, for a trusted key of %j',
    (sign) => {
      const broken = { ...aliceKey, sign }
      expect(openedBy(forBob, bob, [broken], NOW)).toEqual({
        refusal: 'bad-trusted-key',
        from: 'Alice'
      })
    }
  )

  it('names the sender by the reader’s own label for the key, and by the key', () => {
    const renamed = { ...aliceKey, label: 'Al from work' }
    expect(openedBy(forBob, bob, [malloryKey, renamed], NOW)).toEqual({
      entry,
      from: 'Al from work',
      signer: alice.pub.fingerprint
    })
  })

  it('refuses a signed payload that is not a diff at all', () => {
    const inner = innerOf(sealedFor('text', alice, bobKey), bob, audienceOf([bobFp]))
    expect(JSON.parse(Buffer.from(inner.payload, 'base64').toString())).toBe('text')
    expect(openedBy(sealedFor('text', alice, bobKey), bob, [aliceKey], NOW).refusal).toBe(
      'invalid-ttl'
    )
  })
})

describe('what a sealed file is', () => {
  it('holds the format, the recipients, an ephemeral key, a wrapped key each and the sealed diff', () => {
    expect(Object.keys(forBoth).toSorted()).toEqual([
      'ciphertext',
      'epk',
      'format',
      'iv',
      'keys',
      'tag',
      'to'
    ])
    expect(forBoth.format).toBe(SHARE_FORMAT)
    expect(SHARE_FORMAT).toBe('diffbro-share/4')
    expect(forBoth.keys.map((wrapped) => Object.keys(wrapped).toSorted())).toEqual([
      ['iv', 'key', 'salt', 'tag', 'to'],
      ['iv', 'key', 'salt', 'tag', 'to']
    ])
    expect(forBoth.epk).toContain('BEGIN PUBLIC KEY')
  })

  it('says nothing of the diff, its name, its tags or who signed it', () => {
    const text = JSON.stringify(forBoth)
    for (const secret of [
      'release notes',
      'secret left',
      'release',
      alice.pub.fingerprint,
      'Alice'
    ]) {
      expect(text).not.toContain(secret)
      expect(text).not.toContain(Buffer.from(secret).toString('base64').slice(0, 10))
    }
  })

  it('lists its recipients and their keys in one order, however they were given', () => {
    const reversed = sealedFor(entry, alice, [carolKey, bobKey])
    expect(forBoth.to).toEqual([bobFp, carolFp].toSorted())
    expect(reversed.to).toEqual(forBoth.to)
    expect(forBoth.keys.map((wrapped) => wrapped.to)).toEqual(forBoth.to)
  })

  it('names a recipient given twice once', () => {
    const twice = sealedFor(entry, alice, [bobKey, carolKey, bobKey])
    expect(twice.to).toEqual(forBoth.to)
    expect(twice.keys).toHaveLength(2)
  })

  it('takes one recipient on its own as an audience of one', () => {
    expect(forBob.to).toEqual([bobFp])
    expect(openedBy(forBob, bob, [aliceKey], NOW)).toEqual({
      entry,
      from: 'Alice',
      signer: alice.pub.fingerprint
    })
  })

  it('is sealed afresh each time: nothing repeats between two files of the same diff', () => {
    const again = sealedFor(entry, alice, bobKey)
    for (const field of ['epk', 'iv', 'tag', 'ciphertext'] as const) {
      expect(again[field]).not.toBe(forBob[field])
    }
    expect(again.keys[0]?.key).not.toBe(forBob.keys[0]?.key)
  })

  it('seals the diff once, however many it is for', () => {
    const one = Buffer.from(forBob.ciphertext, 'base64').length
    expect(Buffer.from(forBoth.ciphertext, 'base64')).toHaveLength(one)
  })

  it.each([
    [[]],
    [null],
    [undefined],
    [[null]],
    [[{ fingerprint: bobFp }]],
    [[{ box: bob.pub.box }]]
  ])('is not sealed for %j: there is nobody to seal it for', (recipients) => {
    expect(() => sealedFor(entry, alice, recipients)).toThrow('no recipients')
  })

  it('passes over a recipient with no key, and seals for the rest', () => {
    const sealed = sealedFor(entry, alice, [{ fingerprint: carolFp }, bobKey])
    expect(sealed.to).toEqual([bobFp])
  })
})

describe('the name a sealed file is written under', () => {
  it('is thirty-two hex digits and the extension, from the ciphertext alone', () => {
    expect(shareFilename(forBob)).toMatch(/^[0-9a-f]{32}\.diffbro$/)
    expect(shareFilename({ ciphertext: forBob.ciphertext })).toBe(shareFilename(forBob))
    expect(shareFilename({ ...forBob, to: [carolFp], keys: [] })).toBe(shareFilename(forBob))
  })

  it('changes with the ciphertext, so an altered file is also a renamed one', () => {
    expect(shareFilename({ ...forBob, ciphertext: flippedBit(forBob.ciphertext) })).not.toBe(
      shareFilename(forBob)
    )
    expect(shareFilename(sealedFor(entry, alice, bobKey))).not.toBe(shareFilename(forBob))
  })

  it('says nothing of the diff’s own name', () => {
    expect(shareFilename(forBob)).not.toContain('release')
  })
})

describe('identity keys and their fingerprint', () => {
  it('are an Ed25519 signing key and an X25519 agreement key, as PEM', () => {
    expect(Object.keys(alice.priv).toSorted()).toEqual(['box', 'sign'])
    expect(Object.keys(alice.pub).toSorted()).toEqual(['box', 'fingerprint', 'format', 'sign'])
    expect(alice.priv.sign).toContain('BEGIN PRIVATE KEY')
    expect(alice.pub.box).toContain('BEGIN PUBLIC KEY')
    expect(alice.pub.format).toBe('diffbro-key/2')
  })

  it('state a fingerprint of thirty-two hex digits that a recomputation agrees with', () => {
    expect(alice.pub.fingerprint).toMatch(/^[0-9a-f]{32}$/)
    expect(fingerprintOf(alice.pub.sign, alice.pub.box)).toBe(alice.pub.fingerprint)
  })

  it('cover both public keys: change either and the fingerprint changes', () => {
    expect(fingerprintOf(bob.pub.sign, alice.pub.box)).not.toBe(alice.pub.fingerprint)
    expect(fingerprintOf(alice.pub.sign, bob.pub.box)).not.toBe(alice.pub.fingerprint)
    expect(fingerprintOf(alice.pub.box, alice.pub.sign)).not.toBe(alice.pub.fingerprint)
  })

  it('are different for every identity made', () => {
    const made = [alice, bob, carol, mallory].map((identity) => identity.pub.fingerprint)
    expect(new Set(made).size).toBe(4)
  })

  it('give no fingerprint for what is not a key', () => {
    expect(() => fingerprintOf('not a key', alice.pub.box)).toThrow()
    expect(() => fingerprintOf(alice.pub.sign, '')).toThrow()
  })
})

describe('the audience', () => {
  it('is one value of thirty-two hex digits for a set, in whatever order and however often named', () => {
    const audience = audienceOf([bobFp, carolFp])
    expect(audience).toMatch(/^[0-9a-f]{32}$/)
    expect(audienceOf([carolFp, bobFp])).toBe(audience)
    expect(audienceOf([bobFp, carolFp, bobFp])).toBe(audience)
  })

  it('is another value for any other set', () => {
    const audience = audienceOf([bobFp, carolFp])
    expect(audienceOf([bobFp])).not.toBe(audience)
    expect(audienceOf([bobFp, carolFp, mallory.pub.fingerprint])).not.toBe(audience)
    expect(audienceOf([[bobFp, carolFp].toSorted().join('|')])).toBe(audience)
  })
})
