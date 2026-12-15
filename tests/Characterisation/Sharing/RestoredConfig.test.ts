import { describe, expect, it } from 'vitest'
import { VAULT_LIMITS, guardedAnswer, identityFault, vettedConfig } from './bundleSubject'
import { newIdentity, trustedOf } from './sealingSubject'

const alice = newIdentity()
const bob = newIdentity()
const bobKey = trustedOf(bob, 'Bob')
const MALFORMED = { refusal: 'malformed' }
const diff = { name: 'kept', payload: { mode: 'paste' }, tags: ['work'] }

const vaultOf = (count: number): object => ({ diffs: Array.from({ length: count }, () => diff) })
const vaultNamed = (bytes: number): object => ({ diffs: [{ ...diff, name: 'x'.repeat(bytes) }] })
const vaultTagged = (count: number): object => ({
  diffs: [{ ...diff, tags: Array.from({ length: count }, () => 't') }]
})
const withAddress = (email: unknown): object => ({ ...bobKey, email })
const vettedTrust = (email: unknown): unknown =>
  vettedConfig({ trusted: [withAddress(email)] }).trusted

describe('a restored configuration that may not be written', () => {
  it.each([
    ['a signing key that is not a key', { ...bobKey, sign: 'not a pem' }],
    ['an agreement key that is not a key', { ...bobKey, box: '' }],
    ['a fingerprint its keys do not give', { ...bobKey, fingerprint: alice.pub.fingerprint }],
    ['no fingerprint', { ...bobKey, fingerprint: undefined }],
    ['keys that are not text', { ...bobKey, sign: 7 }],
    ['nothing in its place', null]
  ])('is refused whole for a trusted key with %s', (_what, entry) => {
    expect(vettedConfig({ identity: alice, trusted: [bobKey, entry] })).toEqual(MALFORMED)
  })

  it.each([
    [
      'a public key that will not parse',
      { priv: alice.priv, pub: { ...alice.pub, sign: 'not a pem' } }
    ],
    [
      'a public half that states another’s fingerprint',
      { priv: alice.priv, pub: { ...alice.pub, fingerprint: bob.pub.fingerprint } }
    ],
    ['no private signing key', { priv: { box: alice.priv.box }, pub: alice.pub }],
    ['no private agreement key', { priv: { sign: alice.priv.sign }, pub: alice.pub }],
    ['no public half', { priv: alice.priv }],
    ['text in its place', 'identity']
  ])('is refused for an identity with %s', (_what, identity) => {
    expect(vettedConfig({ identity, trusted: [bobKey] })).toEqual(MALFORMED)
  })

  it.each([
    ['text', 'vault'],
    ['a list', [diff]],
    ['no list of diffs', {}],
    ['diffs that are not a list', { diffs: { one: diff } }],
    ['a diff that is not a record', { diffs: [null] }],
    ['a diff with no content', { diffs: [{ name: 'empty' }] }],
    ['a diff whose content is text', { diffs: [{ ...diff, payload: 'text' }] }],
    ['a name that is not text', { diffs: [{ ...diff, name: 7 }] }],
    ['tags that are not a list', { diffs: [{ ...diff, tags: 'work' }] }],
    ['a tag that is not text', { diffs: [{ ...diff, tags: ['work', 7] }] }]
  ])('is refused for a vault bundle that is %s', (_what, vault) => {
    expect(vettedConfig({ vault })).toEqual(MALFORMED)
  })

  it('is refused for a vault bundle over its caps, and taken at each of them', () => {
    expect(VAULT_LIMITS).toEqual({ diffs: 5000, nameBytes: 512, tagsPerDiff: 20 })
    expect(vettedConfig({ vault: vaultOf(5000) }).refusal).toBeUndefined()
    expect(vettedConfig({ vault: vaultOf(5001) })).toEqual(MALFORMED)
    expect(vettedConfig({ vault: vaultNamed(512) }).refusal).toBeUndefined()
    expect(vettedConfig({ vault: vaultNamed(513) })).toEqual(MALFORMED)
    expect(vettedConfig({ vault: { diffs: [{ ...diff, name: 'ž'.repeat(257) }] } })).toEqual(
      MALFORMED
    )
    expect(vettedConfig({ vault: vaultTagged(20) }).refusal).toBeUndefined()
    expect(vettedConfig({ vault: vaultTagged(21) })).toEqual(MALFORMED)
  })

  it('is refused for its snippets by the reason their own check gives, before anything else', () => {
    const snippets = { snippets: [] }
    const seen: unknown[] = []
    const refusing = (given: unknown): string => {
      seen.push(given)
      return 'too-large'
    }
    expect(vettedConfig({ snippets, identity: 'broken' }, refusing)).toEqual({
      refusal: 'too-large'
    })
    expect(seen).toEqual([snippets])
  })
})

describe('a restored configuration that may be written', () => {
  it('hands back the identity, the trust store and the vault bundle as they are', () => {
    const vault = { diffs: [diff, { payload: {} }] }
    expect(vettedConfig({ identity: alice, trusted: [bobKey], vault })).toEqual({
      identity: alice,
      trusted: [bobKey],
      vault
    })
  })

  it('reads what a backup did not carry as nothing to restore', () => {
    expect(vettedConfig({})).toEqual({ identity: null, trusted: null, vault: null })
    expect(vettedConfig({ identity: null, trusted: null, vault: null, snippets: null })).toEqual({
      identity: null,
      trusted: null,
      vault: null
    })
  })

  it('reads a trust store that is not a list as none, and does not write it', () => {
    expect(vettedConfig({ trusted: { [bob.pub.fingerprint]: bobKey } }).trusted).toBeNull()
    expect(vettedConfig({ trusted: 'trusted' }).trusted).toBeNull()
    expect(vettedConfig({ trusted: [] }).trusted).toEqual([])
  })

  it('asks nothing of the snippets when there are none, and passes when their check does', () => {
    const asked: unknown[] = []
    const passing = (given: unknown): null => {
      asked.push(given)
      return null
    }
    expect(vettedConfig({ identity: alice }, passing).refusal).toBeUndefined()
    expect(asked).toEqual([])
    expect(vettedConfig({ snippets: { snippets: [] } }, passing).refusal).toBeUndefined()
    expect(asked).toHaveLength(1)
    expect(vettedConfig({ snippets: { snippets: [] } }).refusal).toBeUndefined()
  })

  it('keeps a trusted key’s address when it is one, and drops it, keeping the key, when it is not', () => {
    expect(vettedTrust('bob@example.com')).toEqual([withAddress('bob@example.com')])
    for (const email of ['bob@example.com\nBcc: eve@example.com', 'not an address', '', 7, null]) {
      expect(vettedTrust(email)).toEqual([bobKey])
    }
    expect(vettedConfig({ trusted: [bobKey] }).trusted).toEqual([bobKey])
  })
})

describe('a channel that needs the identity', () => {
  it('answers that the identity is unavailable, where a rejection would show nothing', async () => {
    const answer = await guardedAnswer(() => Promise.reject(identityFault()))
    expect(answer).toEqual({ refusal: 'identity-unavailable' })
  })

  it.each(['name-empty', 'name-too-long'])('answers a refused key name as %s', async (reason) => {
    expect(await guardedAnswer(() => Promise.reject(new Error(reason)))).toEqual({
      refusal: reason
    })
  })

  it('throws every other fault on', async () => {
    const fault = new Error('disk gone')
    await expect(guardedAnswer(() => Promise.reject(fault))).rejects.toBe(fault)
    await expect(guardedAnswer(() => Promise.reject(new Error('name-taken')))).rejects.toThrow(
      'name-taken'
    )
    await expect(
      guardedAnswer(() => Promise.reject(new Error('identity unavailable')))
    ).rejects.toThrow()
  })

  it('passes what it was asked with through, and what was answered back', async () => {
    const seen: unknown[][] = []
    const answer = await guardedAnswer(
      (...given) => {
        seen.push([...given])
        return Promise.resolve({ fingerprint: 'aa' })
      },
      'first',
      2
    )
    expect(answer).toEqual({ fingerprint: 'aa' })
    expect(seen).toEqual([['first', 2]])
  })
})
