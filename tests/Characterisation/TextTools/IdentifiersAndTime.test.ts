import { describe, expect, it } from 'vitest'
import {
  HASH_LABELS,
  UUID_NAMESPACES,
  epochRows,
  fileSize,
  formatUuid,
  jwtClaims,
  matchingAlgorithm,
  nowEpoch,
  nowLocalInput,
  parseJwt,
  pickToEpoch,
  relativeTime,
  toCanonicalUuid,
  describeUuid,
  uuidV1,
  uuidV4,
  uuidV5,
  uuidV6,
  uuidV7
} from './subject'

const CANONICAL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SAMPLE = '886313e1-3b8a-5372-9b90-0c9aee199e5d'
const HOUR = 3_600_000
const DAY = 86_400_000

const withoutDashes = (uuid: string): string => uuid.replaceAll('-', '')

describe('reading a UUID', () => {
  it('reads anything that is not a UUID as nothing', () => {
    expect(toCanonicalUuid('nope')).toBe('')
    expect(toCanonicalUuid('')).toBe('')
    expect(toCanonicalUuid(SAMPLE.slice(1))).toBe('')
    expect(toCanonicalUuid(`${SAMPLE}0`)).toBe('')
    expect(toCanonicalUuid(SAMPLE.replace('8', 'g'))).toBe('')
  })

  it('normalises every accepted form to canonical', () => {
    expect(toCanonicalUuid(withoutDashes(SAMPLE))).toBe(SAMPLE)
    expect(toCanonicalUuid(`{${SAMPLE}}`)).toBe(SAMPLE)
    expect(toCanonicalUuid(`urn:uuid:${SAMPLE}`)).toBe(SAMPLE)
    expect(toCanonicalUuid(`0X${withoutDashes(SAMPLE).toUpperCase()}`)).toBe(SAMPLE)
    expect(toCanonicalUuid(`  ${SAMPLE.toUpperCase()}\n`)).toBe(SAMPLE)
    expect(toCanonicalUuid(SAMPLE)).toBe(SAMPLE)
  })

  it('names the version and the variant', () => {
    expect(describeUuid(SAMPLE)).toEqual({ version: 5, variant: 'RFC 4122' })
    expect(describeUuid('00000000-0000-0000-0000-000000000000')).toEqual({
      version: 0,
      variant: 'NCS'
    })
    expect(describeUuid('00000000-0000-1000-7000-000000000000').variant).toBe('NCS')
    expect(describeUuid('00000000-0000-1000-b000-000000000000').variant).toBe('RFC 4122')
    expect(describeUuid('00000000-0000-f000-c000-000000000000')).toEqual({
      version: 15,
      variant: 'Microsoft'
    })
    expect(describeUuid('00000000-0000-1000-e000-000000000000').variant).toBe('reserved')
    expect(describeUuid(`{${SAMPLE.toUpperCase()}}`)).toEqual({ version: 5, variant: 'RFC 4122' })
  })

  it('reads missing digits as zero', () => {
    expect(describeUuid('')).toEqual({ version: 0, variant: 'NCS' })
    expect(describeUuid('886313e1-3b8a-53')).toEqual({ version: 5, variant: 'NCS' })
  })

  it('writes each form, in either case', () => {
    expect(formatUuid(SAMPLE)).toBe(SAMPLE)
    expect(formatUuid(SAMPLE.toUpperCase())).toBe(SAMPLE)
    expect(formatUuid(SAMPLE, { form: 'canonical' })).toBe(SAMPLE)
    expect(formatUuid(SAMPLE, { form: 'hex' })).toBe(withoutDashes(SAMPLE))
    expect(formatUuid(SAMPLE, { form: 'urn' })).toBe(`urn:uuid:${SAMPLE}`)
    expect(formatUuid(SAMPLE, { form: 'braced' })).toBe(`{${SAMPLE}}`)
    expect(formatUuid(SAMPLE, { isUpper: true })).toBe(SAMPLE.toUpperCase())
    expect(formatUuid(SAMPLE, { form: 'hex', isUpper: true })).toBe(
      withoutDashes(SAMPLE).toUpperCase()
    )
    expect(formatUuid(SAMPLE, { form: 'urn', isUpper: true })).toBe(
      `urn:uuid:${SAMPLE.toUpperCase()}`
    )
  })
})

describe('generating a UUID', () => {
  it('names the four RFC namespaces', () => {
    expect(UUID_NAMESPACES).toEqual({
      DNS: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
      URL: '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
      OID: '6ba7b812-9dad-11d1-80b4-00c04fd430c8',
      X500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8'
    })
  })

  it.each([
    ['v1', uuidV1, 1],
    ['v4', uuidV4, 4],
    ['v6', uuidV6, 6],
    ['v7', uuidV7, 7]
  ] as const)(
    '%s is well formed, fresh each time and carries its version',
    (_name, make, version) => {
      const made = Array.from({ length: 32 }, () => make())
      for (const uuid of made) {
        expect(uuid).toMatch(CANONICAL)
        expect(describeUuid(uuid)).toEqual({ version, variant: 'RFC 4122' })
      }
      expect(new Set(made).size).toBe(made.length)
    }
  )

  it('v1 and v6 carry a node with the multicast bit set', () => {
    for (const make of [uuidV1, uuidV6]) {
      const nodes = Array.from({ length: 32 }, () => make().slice(24, 26))
      for (const node of nodes) expect(Number.parseInt(node, 16) % 2).toBe(1)
    }
  })

  it('v1 writes the Gregorian timestamp low field first', () => {
    const uuid = uuidV1(1_700_000_000_000)
    expect(uuid.slice(0, 18)).toBe('04afc000-833b-11ee')
    expect(uuidV1(0).slice(0, 18)).toBe('13814000-1dd2-11b2')
  })

  it('v6 writes the same timestamp high field first, so it sorts by time', () => {
    expect(uuidV6(1_700_000_000_000).slice(0, 18)).toBe('1ee833b0-4afc-6000')
    expect(uuidV6(0).slice(0, 18)).toBe('1b21dd21-3814-6000')
    expect(uuidV6(1_000_000_000_000) < uuidV6(2_000_000_000_000)).toBe(true)
  })

  it('v7 leads with the Unix milliseconds, so it sorts by time', () => {
    expect(uuidV7(1_700_000_000_000).slice(0, 13)).toBe('018bcfe5-6800')
    expect(uuidV7(0).slice(0, 13)).toBe('00000000-0000')
    expect(uuidV7(1_000_000_000_000) < uuidV7(2_000_000_000_000)).toBe(true)
    expect(uuidV7(1).slice(14, 15)).toBe('7')
  })

  it('v5 is the SHA-1 of the namespace and the name', async () => {
    expect(await uuidV5(UUID_NAMESPACES.DNS, 'python.org')).toBe(SAMPLE)
    expect(await uuidV5(UUID_NAMESPACES.DNS, 'python.org')).toBe(SAMPLE)
    expect(await uuidV5(UUID_NAMESPACES.URL, 'python.org')).toBe(
      '7af94e2b-4dd9-50f0-9c9a-8a48519bdef0'
    )
    expect(await uuidV5(UUID_NAMESPACES.DNS, 'ünïcode')).toMatch(CANONICAL)
    expect(await uuidV5(UUID_NAMESPACES.DNS, 'other')).not.toBe(SAMPLE)
  })
})

describe('epoch conversions', () => {
  const clockNow = 1_700_003_600_000

  it('has no rows for anything that is not a whole number', () => {
    expect(epochRows('not a date', { unit: 'seconds' })).toEqual([])
    expect(epochRows('', { unit: 'seconds' })).toEqual([])
    expect(epochRows('12.5')).toEqual([])
    expect(epochRows('1e9')).toEqual([])
    expect(epochRows('1700000000 x')).toEqual([])
    expect(epochRows('1234567890123456')).toEqual([])
  })

  it('has no rows for a number past the range of a date', () => {
    expect(epochRows('999999999999999', { unit: 'seconds' })).toEqual([])
    expect(epochRows('999999999999999', { unit: 'millis' })).toHaveLength(3)
  })

  it('reads a seconds timestamp as ISO, relative and local', () => {
    const rows = epochRows(' 1700000000 ', { unit: 'seconds' }, clockNow)
    expect(rows.map((row) => row.key)).toEqual(['ISO 8601', 'Relative', 'Local'])
    expect(rows[0]?.text).toBe('2023-11-14T22:13:20.000Z')
    expect(rows[1]?.text).toBe('1 hour ago')
    expect(rows[2]?.text).toBe(
      new Date(1_700_000_000_000).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'medium'
      })
    )
  })

  it('reads seconds unless told millis, and a time before 1970', () => {
    expect(epochRows('1700000000', {}, clockNow)[0]?.text).toBe('2023-11-14T22:13:20.000Z')
    expect(epochRows('1700000000000', { unit: 'millis' }, clockNow)[0]?.text).toBe(
      '2023-11-14T22:13:20.000Z'
    )
    expect(epochRows('-1', { unit: 'seconds' }, clockNow)[0]?.text).toBe('1969-12-31T23:59:59.000Z')
    expect(epochRows('0', { unit: 'millis' }, HOUR)[1]?.text).toBe('1 hour ago')
  })

  it('reads the clock in the chosen unit', () => {
    expect(nowEpoch('seconds', 1_700_000_000_999)).toBe('1700000000')
    expect(nowEpoch('millis', 1_700_000_000_999)).toBe('1700000000999')
    expect(nowEpoch(undefined, 1_700_000_000_999)).toBe('1700000000')
    expect(Number(nowEpoch())).toBeGreaterThan(1_700_000_000)
    expect(Number(nowEpoch())).toBeLessThan(100_000_000_000)
  })

  it.each([
    [0, 'just now'],
    [999, 'just now'],
    [-999, 'just now'],
    [1000, 'in 1 second'],
    [-1000, '1 second ago'],
    [59_499, 'in 59 seconds'],
    [60_000, 'in 1 minute'],
    [-90_000, '2 minutes ago'],
    [HOUR - 1, 'in 60 minutes'],
    [HOUR, 'in 1 hour'],
    [3 * HOUR, 'in 3 hours'],
    [-HOUR, '1 hour ago'],
    [DAY, 'in 1 day'],
    [-2 * DAY, '2 days ago'],
    [30 * DAY, 'in 1 month'],
    [-60 * DAY, '2 months ago'],
    [365 * DAY, 'in 1 year'],
    [-730 * DAY, '2 years ago']
  ])('phrases a gap of %i ms as %j', (gap, phrase) => {
    expect(relativeTime(gap)).toBe(phrase)
  })

  it('reads nothing from an empty or unparseable wall clock', () => {
    expect(pickToEpoch('', { zone: 'UTC' })).toBe('')
    expect(pickToEpoch('   ')).toBe('')
    expect(pickToEpoch('nonsense', { zone: 'UTC' })).toBe('')
    expect(pickToEpoch('nonsense', { zone: 'Local' })).toBe('')
  })

  it('reads a picked wall clock as UTC, with a space or a T', () => {
    expect(pickToEpoch('2025-07-30T13:00', { unit: 'seconds', zone: 'UTC' })).toBe('1753880400')
    expect(pickToEpoch(' 2025-07-30 13:00 ', { unit: 'seconds', zone: 'UTC' })).toBe('1753880400')
    expect(pickToEpoch('2025-07-30T13:00')).toBe('1753880400')
    expect(pickToEpoch('2025-07-30T13:00', { unit: 'millis' })).toBe('1753880400000')
    expect(pickToEpoch('2025-07-30T13:00:30', { unit: 'seconds' })).toBe('1753880430')
  })

  it('reads a picked wall clock as local time when asked', () => {
    const local = String(new Date(2025, 6, 30, 13, 0).getTime())
    expect(pickToEpoch('2025-07-30T13:00', { unit: 'millis', zone: 'Local' })).toBe(local)
  })

  it('writes the wall clock for a picker, zero padded', () => {
    const moment = new Date('2025-01-02T03:04:59Z')
    expect(nowLocalInput('UTC', moment)).toBe('2025-01-02T03:04')
    expect(nowLocalInput(undefined, moment)).toBe('2025-01-02T03:04')
    expect(nowLocalInput('UTC', new Date('2025-11-12T13:14:00Z'))).toBe('2025-11-12T13:14')
    expect(nowLocalInput('Local', new Date(2025, 0, 2, 3, 4))).toBe('2025-01-02T03:04')
    expect(nowLocalInput('Local', new Date(2025, 10, 12, 13, 14))).toBe('2025-11-12T13:14')
    expect(nowLocalInput()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })

  it('round-trips the picker through the epoch', () => {
    const moment = new Date('2025-07-30T13:05:00Z')
    expect(pickToEpoch(nowLocalInput('UTC', moment), { unit: 'millis', zone: 'UTC' })).toBe(
      String(moment.getTime())
    )
    const local = new Date(2025, 6, 30, 13, 5)
    expect(pickToEpoch(nowLocalInput('Local', local), { unit: 'millis', zone: 'Local' })).toBe(
      String(local.getTime())
    )
  })
})

// The canonical jwt.io HS256 example.
const JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' +
  '.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ' +
  '.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

const NOT_A_JWT = { error: 'Not a JWT — expected header.payload.signature.' }
const UNDECODABLE = { error: 'Could not decode the header or payload.' }

const base64Url = (text: string): string =>
  btoa(String.fromCodePoint(...new TextEncoder().encode(text)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')

describe('decoding a JWT', () => {
  it('refuses what has no header and payload', () => {
    expect(parseJwt('nope')).toEqual(NOT_A_JWT)
    expect(parseJwt('')).toEqual(NOT_A_JWT)
    expect(parseJwt('.payload.sig')).toEqual(NOT_A_JWT)
    expect(parseJwt('header..sig')).toEqual(NOT_A_JWT)
  })

  it('reports a part that is not Base64 or not JSON', () => {
    expect(parseJwt('!!!.@@@.sig')).toEqual(UNDECODABLE)
    expect(parseJwt(`${base64Url('{"alg":"none"}')}.${base64Url('not json')}`)).toEqual(UNDECODABLE)
    expect(parseJwt(`${base64Url('not json')}.${base64Url('{}')}`)).toEqual(UNDECODABLE)
  })

  it('decodes the header and the payload, never the signature', () => {
    expect(parseJwt(`  ${JWT}\n`)).toEqual({
      header: { alg: 'HS256', typ: 'JWT' },
      payload: { sub: '1234567890', name: 'John Doe', iat: 1516239022 }
    })
  })

  it('takes a token with no signature, and URL-safe characters', () => {
    const header = base64Url('{"alg":"none"}')
    const payload = base64Url('{"sub":"ÿþ?>","name":"Zoë 日本"}')
    expect(`${header}${payload}`).toMatch(/[-_]/)
    expect(parseJwt(`${header}.${payload}`)).toEqual({
      header: { alg: 'none' },
      payload: { sub: 'ÿþ?>', name: 'Zoë 日本' }
    })
  })
})

const absolute = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })

describe('reading JWT claims', () => {
  it('survives a token with no header or payload', () => {
    expect(jwtClaims(undefined, undefined, 0)).toEqual({
      alg: '—',
      rows: [],
      isExpired: false,
      isNotYetValid: false
    })
    expect(jwtClaims(null, null, 0).alg).toBe('—')
  })

  it('reads only numeric time claims, in a fixed order', () => {
    const claims = jwtClaims(
      { alg: 'HS256' },
      { exp: 1516242622, sub: 'x', nbf: '1516239022', iat: 1516239022 },
      1516242622 * 1000
    )
    expect(claims).toEqual({
      alg: 'HS256',
      rows: [
        { key: 'iat', epoch: 1516239022, when: absolute(1516239022), relative: '1 hour ago' },
        { key: 'exp', epoch: 1516242622, when: absolute(1516242622), relative: 'just now' }
      ],
      isExpired: true,
      isNotYetValid: false
    })
  })

  it('expires a token at its expiry, not before', () => {
    expect(jwtClaims({}, { exp: 1000 }, 999_999).isExpired).toBe(false)
    expect(jwtClaims({}, { exp: 1000 }, 1_000_000).isExpired).toBe(true)
    expect(jwtClaims({}, { exp: '1000' }, 2_000_000).isExpired).toBe(false)
  })

  it('holds a token back until its not-before, and no longer', () => {
    expect(jwtClaims({}, { nbf: 2000 }, 1_999_999)).toMatchObject({
      isNotYetValid: true,
      isExpired: false
    })
    expect(jwtClaims({}, { nbf: 2000 }, 2_000_000).isNotYetValid).toBe(false)
    expect(jwtClaims({}, { nbf: '2000' }, 0).isNotYetValid).toBe(false)
    expect(jwtClaims({}, { nbf: 2000 }, 1_000_000).rows).toEqual([
      { key: 'nbf', epoch: 2000, when: absolute(2000), relative: 'in 17 minutes' }
    ])
  })
})

const DIGESTS = {
  md5: '9e107d9d372bb6826bd81d3542a419d6',
  sha256: 'D7A8FBB307D7809469CA9ABCB0082E4F8D5651E46D3CDB762D02D0BF37C9E592',
  crc32: '414fa339',
  sha1: ''
}

describe('matching a pasted checksum', () => {
  it('checks nothing until something is pasted', () => {
    expect(matchingAlgorithm('', DIGESTS)).toEqual({ algorithm: null, isChecked: false })
    expect(matchingAlgorithm('   ', DIGESTS)).toEqual({ algorithm: null, isChecked: false })
  })

  it('says so when nothing matches', () => {
    expect(matchingAlgorithm('deadbeef', DIGESTS)).toEqual({ algorithm: null, isChecked: true })
    expect(matchingAlgorithm('abc', undefined)).toEqual({ algorithm: null, isChecked: true })
    expect(matchingAlgorithm('abc', {})).toEqual({ algorithm: null, isChecked: true })
  })

  it('names the algorithm a digest belongs to', () => {
    expect(matchingAlgorithm(DIGESTS.sha256, DIGESTS)).toEqual({
      algorithm: 'sha256',
      isChecked: true
    })
    expect(matchingAlgorithm(DIGESTS.crc32, DIGESTS).algorithm).toBe('crc32')
  })

  it('ignores case, surrounding space and a trailing file name', () => {
    expect(matchingAlgorithm(`  ${DIGESTS.md5.toUpperCase()}  `, DIGESTS).algorithm).toBe('md5')
    expect(matchingAlgorithm(`${DIGESTS.md5}  archive.zip`, DIGESTS).algorithm).toBe('md5')
    expect(matchingAlgorithm(`${DIGESTS.md5}\t*archive.zip`, DIGESTS).algorithm).toBe('md5')
    expect(matchingAlgorithm(DIGESTS.sha256.toLowerCase(), DIGESTS).algorithm).toBe('sha256')
  })

  it('labels the five algorithms', () => {
    expect(HASH_LABELS).toEqual({
      md5: 'MD5',
      sha1: 'SHA-1',
      sha256: 'SHA-256',
      sha512: 'SHA-512',
      crc32: 'CRC32'
    })
  })
})

describe('a file size', () => {
  it('says nothing for what is not a size', () => {
    expect(fileSize(undefined)).toBe('')
    expect(fileSize(-1)).toBe('')
    expect(fileSize(Number.NaN)).toBe('')
    expect(fileSize(Number.POSITIVE_INFINITY)).toBe('')
  })

  it('reads in the unit that suits it', () => {
    expect(fileSize(0)).toBe('0 B')
    expect(fileSize(512)).toBe('512 B')
    expect(fileSize(1023)).toBe('1023 B')
    expect(fileSize(1024)).toBe('1.0 KB')
    expect(fileSize(2048)).toBe('2.0 KB')
    expect(fileSize(1536)).toBe('1.5 KB')
    expect(fileSize(5 * 1024 ** 2)).toBe('5.0 MB')
    expect(fileSize(3 * 1024 ** 3)).toBe('3.0 GB')
    expect(fileSize(1024 ** 4)).toBe('1.0 TB')
    expect(fileSize(2048 * 1024 ** 4)).toBe('2048.0 TB')
  })
})
