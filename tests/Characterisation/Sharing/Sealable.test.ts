import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TTL_HOURS,
  MAX_KEEP_HOURS,
  keepSpan,
  refusalText,
  sealableFromDraft,
  sealableFromEntry,
  textOf
} from './windowSubject'

const HOUR_MS = 3_600_000
const NOW = 1_700_000_000_000

describe('how long a diff is kept', () => {
  it('defaults to an hour and is capped at a week', () => {
    expect(DEFAULT_TTL_HOURS).toBe(1)
    expect(MAX_KEEP_HOURS).toBe(168)
  })

  it.each([
    [1, HOUR_MS],
    [24, 24 * HOUR_MS],
    [168, 168 * HOUR_MS],
    [169, 168 * HOUR_MS],
    [10_000, 168 * HOUR_MS],
    [0.5, 0.5 * HOUR_MS],
    [0.1, 0.1 * HOUR_MS],
    [0.01, 0.1 * HOUR_MS],
    [-5, 0.1 * HOUR_MS],
    [0, HOUR_MS],
    [null, HOUR_MS],
    [undefined, HOUR_MS],
    [Number.NaN, HOUR_MS]
  ])('keeps %j hours for %i milliseconds', (hours, span) => {
    expect(keepSpan(hours)).toBe(span)
  })
})

describe('a saved diff, made ready to seal', () => {
  const entry = { name: 'notes', createdAt: NOW - 5000, expiresAt: NOW + HOUR_MS, tags: ['a'] }

  it('travels with the window its sender gave it, so both copies end together', () => {
    expect(sealableFromEntry(entry, { left: 'l' }, NOW + 99)).toEqual({
      name: 'notes',
      createdAt: NOW - 5000,
      expiresAt: NOW + HOUR_MS,
      snapshot: { left: 'l' },
      tags: ['a']
    })
  })

  it('gives a diff kept for good a full week from now: sealing needs an end', () => {
    const kept = { ...entry, expiresAt: null }
    expect(sealableFromEntry(kept, {}, NOW)).toMatchObject({
      createdAt: NOW,
      expiresAt: NOW + 168 * HOUR_MS
    })
  })

  it('reads the clock when it is given no time', () => {
    const before = Date.now()
    const sealable = sealableFromEntry({ ...entry, expiresAt: null }, {})
    expect(sealable.createdAt).toBeGreaterThanOrEqual(before)
    expect(sealable.createdAt).toBeLessThanOrEqual(Date.now())
  })

  it.each([
    [
      ['release', 'imported', 'q3'],
      ['release', 'q3']
    ],
    [['imported'], []],
    [undefined, []],
    [null, []]
  ])('sends the tags %j as %j: the imported mark stays here', (tags, sent) => {
    expect(sealableFromEntry({ ...entry, tags }, {}, NOW).tags).toEqual(sent)
  })
})

describe('the diff on screen, made ready to seal', () => {
  const draft = { name: 'draft', ttlHours: 24, snapshot: { left: 'l' }, tags: ['a', 'imported'] }

  it('starts its window now and ends it when the draft says', () => {
    expect(sealableFromDraft(draft, NOW)).toEqual({
      name: 'draft',
      createdAt: NOW,
      expiresAt: NOW + 24 * HOUR_MS,
      snapshot: { left: 'l' },
      tags: ['a']
    })
  })

  it.each([
    [null, 168 * HOUR_MS],
    [1000, 168 * HOUR_MS],
    [undefined, HOUR_MS],
    [0, HOUR_MS]
  ])('keeps a draft asking for %j hours for %i milliseconds', (ttlHours, span) => {
    expect(sealableFromDraft({ ...draft, ttlHours }, NOW).expiresAt).toBe(NOW + span)
  })

  it('reads the clock when it is given no time', () => {
    const before = Date.now()
    expect(sealableFromDraft(draft).createdAt).toBeGreaterThanOrEqual(before)
  })

  it('sends a plain copy of the snapshot, never the live one', () => {
    const snapshot = { left: { text: 'l' }, when: new Date(NOW), skipped: undefined }
    const sealable = sealableFromDraft({ ...draft, snapshot }, NOW)
    expect(sealable.snapshot).toEqual({ left: { text: 'l' }, when: new Date(NOW).toISOString() })
    expect(sealable.snapshot).not.toBe(snapshot)
  })

  it.each([[undefined], [null]])('sends the snapshot %j as nothing', (snapshot) => {
    expect(sealableFromDraft({ ...draft, snapshot }, NOW).snapshot).toBeNull()
  })
})

describe('what a refusal says', () => {
  const codes = {
    'not-a-share-file': 'shareErrors.notAShareFile',
    'not-for-you': 'shareErrors.notForYou',
    tampered: 'shareErrors.tampered',
    'unknown-signer': 'shareErrors.unknownSigner',
    'bad-signature': 'shareErrors.badSignature',
    'bad-trusted-key': 'shareErrors.badTrustedKey',
    expired: 'shareErrors.expired',
    'invalid-ttl': 'shareErrors.invalidTtl',
    'unknown-recipient': 'shareErrors.unknownRecipient',
    renamed: 'shareErrors.renamed',
    'identity-unavailable': 'shareErrors.identityUnavailable',
    'vault-key-unavailable': 'shareErrors.vaultKeyUnavailable',
    'not-a-snippet-file': 'shareErrors.notASnippetFile',
    'wrong-passphrase': 'shareErrors.wrongPassphrase',
    corrupted: 'shareErrors.corrupted',
    malformed: 'shareErrors.malformed',
    'too-large': 'shareErrors.tooLarge'
  }

  it.each(Object.entries(codes))('has its own words for %s', (code, key) => {
    expect(refusalText(code)).toBe(textOf(key))
    expect(refusalText(code)).not.toBe(key)
    expect(refusalText(code, 'shareErrors.importFailed')).toBe(textOf(key))
  })

  it('says every code differently', () => {
    const said = Object.keys(codes).map((code) => refusalText(code))
    expect(new Set(said).size).toBe(said.length)
  })

  it.each([['some-new-code'], [undefined], [null], ['toString']])(
    'says the fallback for the code %j',
    (code) => {
      expect(refusalText(code)).toBe(textOf('shareErrors.fallback'))
      expect(refusalText(code, 'shareErrors.sharingFailed')).toBe(
        textOf('shareErrors.sharingFailed')
      )
    }
  )
})
