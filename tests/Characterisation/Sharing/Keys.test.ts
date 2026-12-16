import { describe, expect, it } from 'vitest'
import {
  MAX_KEY_NAME,
  MAX_KEY_TEXT_BYTES,
  distinctKeyName,
  holderOf,
  importedKeyName,
  isSameKeyName,
  keyNameLength,
  keyNameProblem,
  keyReadRefusal,
  normalizeKeyName,
  pairingKeyText,
  parsedKeyText,
  parsedPairingKey
} from './keysSubject'
import {
  KEY_FORMAT,
  ROTATION_FORMAT,
  decodedPublicKey,
  encodedPublicKey,
  isAcceptedKeyFormat,
  isRotationValid,
  newIdentity,
  rebuiltPublicKey,
  signedRotation
} from './sealingSubject'

const WHEN = 1_765_400_000_000
const previous = newIdentity()
const next = newIdentity()
const stranger = newIdentity()
const record = signedRotation(previous, next, WHEN)

describe('a rotation record that vouches for nothing', () => {
  it('is refused when the previous key did not sign it', () => {
    const forged = signedRotation(stranger, next, WHEN)
    const claimed = { ...forged, from: previous.pub.fingerprint }
    expect(isRotationValid(forged, previous.pub.sign, next.pub)).toBe(false)
    expect(isRotationValid(claimed, previous.pub.sign, next.pub)).toBe(false)
    expect(
      isRotationValid({ ...record, byPrevious: forged.byPrevious }, previous.pub.sign, next.pub)
    ).toBe(false)
  })

  it('is refused when the new key did not claim it', () => {
    const forged = signedRotation(previous, stranger, WHEN)
    expect(isRotationValid({ ...record, bySelf: forged.bySelf }, previous.pub.sign, next.pub)).toBe(
      false
    )
    expect(
      isRotationValid({ ...record, bySelf: record.byPrevious }, previous.pub.sign, next.pub)
    ).toBe(false)
  })

  it('is refused for a key it does not name, however well it is signed', () => {
    expect(isRotationValid(record, previous.pub.sign, stranger.pub)).toBe(false)
    expect(
      isRotationValid(record, previous.pub.sign, { sign: next.pub.sign, box: stranger.pub.box })
    ).toBe(false)
  })

  it('is refused when checked against a key other than the one already trusted', () => {
    expect(isRotationValid(record, stranger.pub.sign, next.pub)).toBe(false)
    expect(isRotationValid(record, next.pub.sign, next.pub)).toBe(false)
    expect(isRotationValid(record, 'not a key', next.pub)).toBe(false)
  })

  it.each([
    ['the key it comes from', { from: stranger.pub.fingerprint }],
    ['the key it goes to', { to: stranger.pub.fingerprint }],
    ['when it was made', { at: WHEN + 1 }]
  ])('is refused once %s is edited', (_what, change) => {
    expect(isRotationValid({ ...record, ...change }, previous.pub.sign, next.pub)).toBe(false)
  })

  it.each([
    ['another format', { format: 'diffbro-rotation/2' }],
    ['no format', { format: undefined }],
    ['a from that is not text', { from: 7 }],
    ['a to that is not text', { to: null }],
    ['a time that is not a number', { at: String(WHEN) }],
    ['a time that is not finite', { at: Number.POSITIVE_INFINITY }],
    ['no signature by the previous key', { byPrevious: undefined }],
    ['no signature by the new key', { bySelf: '' }],
    ['a signature that is not base64', { byPrevious: '!!!' }]
  ])('is refused with %s', (_what, change) => {
    expect(isRotationValid({ ...record, ...change }, previous.pub.sign, next.pub)).toBe(false)
  })

  it.each([null, undefined, 'record', 7, [], {}])('is refused when it is %j', (given) => {
    expect(isRotationValid(given, previous.pub.sign, next.pub)).toBe(false)
  })
})

describe('a rotation record', () => {
  it('names both keys and when, and is signed by each of them', () => {
    expect(record).toMatchObject({
      format: ROTATION_FORMAT,
      from: previous.pub.fingerprint,
      to: next.pub.fingerprint,
      at: WHEN
    })
    expect(Object.keys(record).toSorted()).toEqual([
      'at',
      'byPrevious',
      'bySelf',
      'format',
      'from',
      'to'
    ])
    expect(record.byPrevious).toMatch(/^[A-Za-z0-9+/]{86}==$/)
    expect(record.bySelf).toMatch(/^[A-Za-z0-9+/]{86}==$/)
    expect(ROTATION_FORMAT).toBe('diffbro-rotation/1')
    expect(record.byPrevious).not.toBe(record.bySelf)
  })

  it('is vouched for by both keys, checked against the key already trusted', () => {
    expect(isRotationValid(record, previous.pub.sign, next.pub)).toBe(true)
  })

  it('is dated now when no time is given', () => {
    const before = Date.now()
    const { at: madeAt } = signedRotation(previous, next)
    expect(madeAt).toBeGreaterThanOrEqual(before)
    expect(madeAt).toBeLessThanOrEqual(Date.now())
  })
})

describe('a public key as it travels', () => {
  it('is accepted in the current format only', () => {
    expect(KEY_FORMAT).toBe('diffbro-key/2')
    expect(isAcceptedKeyFormat('diffbro-key/2')).toBe(true)
    for (const format of [
      'diffbro-key/1',
      'diffbro-key/3',
      'diffbro-share/4',
      '',
      null,
      undefined,
      2
    ]) {
      expect(isAcceptedKeyFormat(format)).toBe(false)
    }
  })

  it('is encoded as an opaque envelope, not as JSON, and decodes to what it was', () => {
    const key = { ...next.pub, label: 'Ana' }
    const text = encodedPublicKey(key)
    expect(text).toMatch(/^dbk1:[A-Za-z0-9+/]+=*$/)
    expect(text).not.toContain('BEGIN PUBLIC KEY')
    expect(decodedPublicKey(text)).toEqual(key)
    expect(decodedPublicKey(`  ${text}\n`)).toEqual(key)
  })

  it.each([
    ['plain JSON', JSON.stringify(next.pub)],
    ['a PEM', next.pub.sign],
    ['nothing', ''],
    ['an envelope of another kind', `dbk2:${Buffer.from('{}').toString('base64')}`],
    ['an envelope that holds no JSON', 'dbk1:!!!!'],
    ['a number', 7],
    ['null', null]
  ])('is not decoded from %s', (_what, text) => {
    expect(() => decodedPublicKey(text)).toThrow()
  })

  it('is rebuilt to the current format with the key material alone', () => {
    const noisy = {
      ...next.pub,
      format: 'diffbro-key/1',
      label: 'Ana',
      fingerprint: 'claimed',
      extra: 1
    }
    expect(rebuiltPublicKey(noisy)).toEqual({
      format: KEY_FORMAT,
      sign: next.pub.sign,
      box: next.pub.box
    })
  })

  it('carries a rotation record through a rebuild, and none where there is none', () => {
    expect(rebuiltPublicKey({ ...next.pub, rotation: record })).toEqual({
      format: KEY_FORMAT,
      sign: next.pub.sign,
      box: next.pub.box,
      rotation: record
    })
    expect(Object.keys(rebuiltPublicKey(next.pub))).not.toContain('rotation')
    expect(Object.keys(rebuiltPublicKey({ ...next.pub, rotation: null }))).not.toContain('rotation')
  })
})

describe('a pasted block that is not a key', () => {
  it.each([
    ['nothing', '', 'empty'],
    ['only wrapping', '```\n```', 'empty'],
    ['prose', 'here is my key!', 'not a key envelope'],
    ['a PEM', next.pub.sign, 'not a key envelope'],
    ['text that is not text', 7, 'too large'],
    ['nothing at all', null, 'too large'],
    ['text over the size cap', `dbk1:${'A'.repeat(64 * 1024)}`, 'too large']
  ])('refuses %s', (_what, text, refusal) => {
    expect(parsedKeyText(text)).toEqual({ refusal })
  })

  it.each([
    ['an older format', { ...next.pub, format: 'diffbro-key/1' }],
    ['no signing key', { ...next.pub, sign: undefined }],
    ['no agreement key', { ...next.pub, box: '' }],
    ['no key at all', { format: KEY_FORMAT }]
  ])('refuses an envelope with %s', (_what, key) => {
    expect(parsedKeyText(encodedPublicKey(key))).toEqual({ refusal: 'bad format' })
  })

  it('refuses a key whose name is over the limit, rather than cutting it', () => {
    const named = { ...next.pub, label: 'x'.repeat(MAX_KEY_NAME + 1) }
    expect(parsedKeyText(encodedPublicKey(named))).toEqual({ refusal: 'name-too-long' })
    expect(
      parsedKeyText(encodedPublicKey({ ...next.pub, label: 'x'.repeat(MAX_KEY_NAME) })).refusal
    ).toBeUndefined()
  })

  it('refuses key material that is not a key', () => {
    const parsed = parsedKeyText(encodedPublicKey({ ...next.pub, sign: 'not a key' }))
    expect(Object.keys(parsed)).toEqual(['refusal'])
    expect(parsed.refusal).toContain('unsupported')
  })

  it('takes exactly the size cap, and nothing over it', () => {
    expect(MAX_KEY_TEXT_BYTES).toBe(64 * 1024)
    expect(parsedKeyText('x'.repeat(MAX_KEY_TEXT_BYTES)).refusal).toBe('not a key envelope')
    expect(parsedKeyText('x'.repeat(MAX_KEY_TEXT_BYTES + 1)).refusal).toBe('too large')
  })
})

describe('a pasted block that is a key', () => {
  const text = encodedPublicKey({ ...next.pub, label: '  Ana   Jones ' })
  const parsed = {
    key: { format: KEY_FORMAT, sign: next.pub.sign, box: next.pub.box },
    fp: next.pub.fingerprint,
    defaultLabel: 'Ana Jones'
  }

  it('is read as the key rebuilt, its fingerprint recomputed, and its name tidied', () => {
    expect(parsedKeyText(text)).toEqual(parsed)
  })

  it.each([
    ['a code fence', `\`\`\`\n${text}\n\`\`\``],
    ['a code fence with a language', `\`\`\`text\n${text}\n\`\`\``],
    ['single backticks', `\`${text}\``],
    ['whitespace', `\n\n   ${text}  \n`],
    [
      'a fence in capitals, set in from the margin, with blank lines after it',
      `   \`\`\`TEXT\n\n\n${text}\n\`\`\`  `
    ],
    ['several backticks either side', `\`\`${text}\`\``]
  ])('is read through %s', (_what, wrapped) => {
    expect(parsedKeyText(wrapped)).toEqual(parsed)
  })

  it('is not read through quotes, straight or curly, or with text before the fence', () => {
    expect(parsedKeyText(`“${text}”`).refusal).toBe('not a key envelope')
    expect(parsedKeyText(`"${text}"`).refusal).toBe('not a key envelope')
    // A fence with no line break takes the envelope's own first letters for a language.
    expect(parsedKeyText(`\`\`\`${text}\`\`\``).refusal).toBe('not a key envelope')
    expect(parsedKeyText(`my key: \`\`\`${text}\`\`\``).refusal).toBe('not a key envelope')
  })

  it('never trusts the fingerprint a key states: the material decides', () => {
    const lying = encodedPublicKey({ ...next.pub, fingerprint: previous.pub.fingerprint })
    expect(parsedKeyText(lying).fp).toBe(next.pub.fingerprint)
  })

  it('gives a key with no name an empty one', () => {
    expect(parsedKeyText(encodedPublicKey(next.pub)).defaultLabel).toBe('')
  })

  it('keeps a rotation record that travels with it', () => {
    const rotated = encodedPublicKey({ ...next.pub, rotation: record })
    expect(parsedKeyText(rotated).key).toMatchObject({ rotation: record })
  })
})

describe('a key exchanged by pairing', () => {
  it('travels without its name, so a machine that checks the limit accepts it', () => {
    const sent = pairingKeyText({ ...next.pub, label: 'x'.repeat(200) })
    expect(decodedPublicKey(sent)).toEqual(next.pub)
    expect(parsedKeyText(sent).defaultLabel).toBe('')
  })

  it('is read whatever name is inside it: pairing saves it under the name clicked', () => {
    const named = encodedPublicKey({ ...next.pub, label: 'x'.repeat(200) })
    expect(parsedKeyText(named).refusal).toBe('name-too-long')
    expect(parsedPairingKey(named)).toEqual({
      key: { format: KEY_FORMAT, sign: next.pub.sign, box: next.pub.box },
      fp: next.pub.fingerprint,
      defaultLabel: ''
    })
  })

  it('is still refused when it is not a key', () => {
    expect(parsedPairingKey('prose').refusal).toBe('not a key envelope')
    expect(parsedPairingKey(encodedPublicKey({ format: KEY_FORMAT })).refusal).toBe('bad format')
  })
})

describe('a key’s name', () => {
  const trusted = [
    { fingerprint: 'aa', label: 'Ana' },
    { fingerprint: 'bb', label: 'Ben' }
  ]

  it('is tidied: control characters become spaces, runs of space one, the ends trimmed', () => {
    expect(normalizeKeyName('  Ana\t\nJones\u0000 \u007f x ')).toBe('Ana Jones x')
    expect(normalizeKeyName('Ana')).toBe('Ana')
    for (const name of [null, undefined, 7, ['Ana'], {}]) expect(normalizeKeyName(name)).toBe('')
  })

  it('is measured in characters as a reader counts them', () => {
    expect(keyNameLength('Ana')).toBe(3)
    expect(keyNameLength('👩‍👩‍👧')).toBe(1)
    expect(keyNameLength('é')).toBe(1)
    expect(keyNameLength('')).toBe(0)
  })

  it('may be forty characters, and no more, and not empty', () => {
    expect(MAX_KEY_NAME).toBe(40)
    expect(keyNameProblem('x'.repeat(40))).toBeNull()
    expect(keyNameProblem('👩‍👩‍👧'.repeat(40))).toBeNull()
    expect(keyNameProblem('x'.repeat(41))).toBe('too-long')
    expect(keyNameProblem(`  ${'x'.repeat(40)}  `)).toBeNull()
    for (const name of ['', '   ', '\t\n', null, undefined, 7])
      expect(keyNameProblem(name)).toBe('empty')
  })

  it('is the same as another whatever its case or spacing', () => {
    expect(isSameKeyName('Ana Jones', '  ana   JONES ')).toBe(true)
    expect(isSameKeyName('Ana', 'Anna')).toBe(false)
    expect(isSameKeyName('', null)).toBe(true)
  })

  it('is taken when another key wears it, and not by the key itself', () => {
    expect(holderOf(trusted, ' ana ', 'cc')).toEqual({ fingerprint: 'aa', label: 'Ana' })
    expect(holderOf(trusted, 'Ana', 'aa')).toBeNull()
    expect(holderOf(trusted, 'Cy', 'cc')).toBeNull()
    expect(holderOf([], 'Ana', 'cc')).toBeNull()
  })

  it('is made distinct with the first free number after it', () => {
    expect(distinctKeyName('Ana', trusted)).toBe('Ana (2)')
    expect(distinctKeyName('Ana', [...trusted, { fingerprint: 'cc', label: 'ana (2)' }])).toBe(
      'Ana (3)'
    )
    expect(distinctKeyName(' Cy ', trusted)).toBe('Cy (2)')
  })

  it('is shortened to make room for the number, never past the limit', () => {
    const long = 'x'.repeat(40)
    const distinct = distinctKeyName(long, [{ fingerprint: 'aa', label: long }])
    expect(distinct).toBe(`${'x'.repeat(36)} (2)`)
    expect(keyNameLength(distinct)).toBe(40)
    expect(distinctKeyName(`${'x'.repeat(35)} yy`, [])).toBe(`${'x'.repeat(35)} (2)`)
  })

  it('does not count the key’s own name against it when making it distinct', () => {
    const own = [{ fingerprint: 'aa', label: 'Ana (2)' }]
    expect(distinctKeyName('Ana', own, 'aa')).toBe('Ana (2)')
    expect(distinctKeyName('Ana', own)).toBe('Ana (3)')
  })

  it('is refused, never cut, when a key brings one that is too long', () => {
    expect(importedKeyName('  Ana  Jones ')).toEqual({ name: 'Ana Jones' })
    expect(importedKeyName('x'.repeat(40))).toEqual({ name: 'x'.repeat(40) })
    expect(importedKeyName('x'.repeat(41))).toEqual({ refusal: 'name-too-long' })
    expect(importedKeyName(undefined)).toEqual({ name: '' })
  })

  it('is why a key read failed only when it was too long', () => {
    expect(keyReadRefusal(new Error('name-too-long'))).toBe('name-too-long')
    expect(keyReadRefusal(new Error('bad format'))).toBe('not-a-key')
    expect(keyReadRefusal(new Error('bad format'), 'no-key')).toBe('no-key')
    expect(keyReadRefusal(null)).toBe('not-a-key')
    expect(keyReadRefusal('name-too-long')).toBe('not-a-key')
  })
})
