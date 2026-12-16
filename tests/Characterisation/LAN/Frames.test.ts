import { describe, expect, it } from 'vitest'
import { FRAME_LIMITS, encodeFrame, frameReader, isValidHeader } from './subject'

const ANA = 'ab'.repeat(16)
const NONCE = Buffer.alloc(32, 7).toString('base64')
const KEY = 'dbk1:abc'

const VALID = [
  { type: 'add-request', key: KEY, name: 'Ana', commit: NONCE },
  { type: 'add-reply', key: KEY, name: 'Ben', nonce: NONCE },
  { type: 'add-reveal', nonce: NONCE },
  { type: 'add-result', result: 'matched' },
  { type: 'item', fp: ANA },
  { type: 'item-ack', ok: true, sig: 'sig' },
  { type: 'item-ack', ok: false, reason: 'inbox-full', sig: 'sig' },
  { type: 'revoke-ack', sig: 'sig' },
  { type: 'revoke', fp: ANA, at: 1_700_000_000_000, sig: 'sig' }
]

class Header {
  public readonly type = 'add-reveal'
  public readonly nonce = NONCE
}

describe('a frame header', () => {
  it.each(VALID)('is taken as $type', (header) => {
    expect(isValidHeader(header)).toBe(true)
  })

  it.each(['matched', 'mismatched', 'cancelled', 'expired', 'accepted', 'declined'])(
    'takes the result %s',
    (outcome) => {
      expect(isValidHeader({ type: 'add-result', result: outcome })).toBe(true)
    }
  )

  it.each([
    [null],
    [undefined],
    ['item'],
    [7],
    [[]],
    [{}],
    [{ type: 'nope' }],
    [{ type: 'constructor' }],
    [{ type: 'toString' }],
    [{ type: '__proto__' }],
    [{ type: 'item' }],
    [{ type: 'item', fp: ANA.toUpperCase() }],
    [{ type: 'item', fp: ANA.slice(1) }],
    [{ type: 'item', fp: `${ANA}0` }],
    [{ type: 'item', fp: ANA, extra: 1 }],
    [{ type: 'item', fp: ANA, toString: 1 }],
    [{ type: 'add-request', key: 'abc', name: 'Ana', commit: NONCE }],
    [{ type: 'add-request', key: `dbk1:${'x'.repeat(4092)}`, name: 'Ana', commit: NONCE }],
    [{ type: 'add-request', key: KEY, name: '', commit: NONCE }],
    [{ type: 'add-request', key: KEY, name: 'x'.repeat(65), commit: NONCE }],
    [{ type: 'add-request', key: KEY, name: 7, commit: NONCE }],
    [{ type: 'add-request', key: KEY, name: 'Ana', commit: 'short' }],
    [{ type: 'add-request', key: KEY, name: 'Ana', commit: `${NONCE}=` }],
    [{ type: 'add-request', key: KEY, name: 'Ana' }],
    [{ type: 'add-reply', key: KEY, name: 'Ben', nonce: NONCE.replace('=', '*') }],
    [{ type: 'add-reveal' }],
    [{ type: 'add-result', result: 'won' }],
    [{ type: 'add-result', result: ['matched'] }],
    [{ type: 'item-ack', ok: 'yes', sig: 'sig' }],
    [{ type: 'item-ack', ok: true }],
    [{ type: 'item-ack', ok: true, sig: '' }],
    [{ type: 'item-ack', ok: true, sig: 'x'.repeat(201) }],
    [{ type: 'item-ack', ok: false, reason: '', sig: 'sig' }],
    [{ type: 'item-ack', ok: false, reason: 'x'.repeat(65), sig: 'sig' }],
    [{ type: 'revoke', fp: ANA, at: 1.5, sig: 'sig' }],
    [{ type: 'revoke', fp: ANA, at: '1', sig: 'sig' }],
    [{ type: 'revoke', fp: ANA, at: 1, sig: 'x'.repeat(513) }],
    [{ type: 'revoke-ack' }]
  ])('is refused as %j', (header) => {
    expect(isValidHeader(header)).toBe(false)
  })

  it('is refused when it is not a plain object', () => {
    expect(isValidHeader(new Header())).toBe(false)
    expect(
      isValidHeader(Object.assign(Object.create(null), { type: 'add-reveal', nonce: NONCE }))
    ).toBe(false)
  })

  it('takes a key and a name right at their caps', () => {
    const key = `dbk1:${'x'.repeat(4091)}`
    expect(isValidHeader({ type: 'add-request', key, name: 'x'.repeat(64), commit: NONCE })).toBe(
      true
    )
    expect(isValidHeader({ type: 'revoke', fp: ANA, at: 1, sig: 'x'.repeat(512) })).toBe(true)
    expect(isValidHeader({ type: 'item-ack', ok: true, sig: 'x'.repeat(200) })).toBe(true)
  })
})

describe('writing a frame', () => {
  it('refuses a header that is not one', () => {
    expect(() => encodeFrame({ type: 'nope' })).toThrow('bad-frame')
    expect(() => encodeFrame({ type: 'item', fp: 'x' }, Buffer.from('b'))).toThrow('bad-frame')
  })

  it('refuses a body on anything but an item, and an item over the cap', () => {
    expect(() => encodeFrame({ type: 'add-reveal', nonce: NONCE }, Buffer.from('x'))).toThrow(
      'frame-too-large'
    )
    const over = Buffer.alloc(FRAME_LIMITS.item + 1)
    expect(() => encodeFrame({ type: 'item', fp: ANA }, over)).toThrow('frame-too-large')
    expect(FRAME_LIMITS).toEqual({ header: 8 * 1024, item: 25 * 1024 * 1024 })
  })

  // Every field is under its cap in characters, but a character can be three bytes.
  it('refuses a header whose bytes run past the cap, though each field is within its own', () => {
    const key = `dbk1:${'€'.repeat(4091)}`
    const header = { type: 'add-request', key, name: 'Ana', commit: `${'A'.repeat(43)}=` }
    expect(isValidHeader(header)).toBe(true)
    expect(() => encodeFrame(header)).toThrow('frame-too-large')
  })

  it('writes two lengths, each before what it announces', () => {
    const header = { type: 'item', fp: ANA }
    const frame = encodeFrame(header, Buffer.from('body'))
    const json = JSON.stringify(header)
    expect(frame.readUInt32BE(0)).toBe(json.length)
    expect(frame.subarray(4, 4 + json.length).toString()).toBe(json)
    expect(frame.readUInt32BE(4 + json.length)).toBe(4)
    expect(frame.subarray(8 + json.length).toString()).toBe('body')
    const bare = encodeFrame({ type: 'add-reveal', nonce: NONCE })
    expect(bare.readUInt32BE(bare.length - 4)).toBe(0)
    expect(bare).toHaveLength(8 + bare.readUInt32BE(0))
  })
})

const raw = (headerText: string, bodyLength: number, body = Buffer.alloc(0)): Buffer => {
  const json = Buffer.from(headerText)
  const lengths = [Buffer.alloc(4), Buffer.alloc(4)]
  lengths[0]?.writeUInt32BE(json.length)
  lengths[1]?.writeUInt32BE(bodyLength)
  return Buffer.concat([lengths[0] ?? json, json, lengths[1] ?? json, body])
}

describe('reading frames', () => {
  it('refuses a header longer than the cap before any of it has arrived', () => {
    const start = Buffer.alloc(4)
    start.writeUInt32BE(FRAME_LIMITS.header + 1)
    expect(() => frameReader().push(start)).toThrow('frame-too-large')
    start.writeUInt32BE(FRAME_LIMITS.header)
    expect(frameReader().push(start)).toEqual([])
  })

  it('refuses a body longer than its kind allows before any of it has arrived', () => {
    const sealed = JSON.stringify({ type: 'item', fp: ANA })
    expect(() => frameReader().push(raw(sealed, FRAME_LIMITS.item + 1))).toThrow('frame-too-large')
    expect(frameReader().push(raw(sealed, FRAME_LIMITS.item))).toEqual([])
    const reveal = JSON.stringify({ type: 'add-reveal', nonce: NONCE })
    expect(() => frameReader().push(raw(reveal, 1))).toThrow('frame-too-large')
  })

  it.each([
    ['{ nope'],
    ['null'],
    ['[]'],
    ['"item"'],
    [JSON.stringify({ type: 'nope' })],
    [JSON.stringify({ type: 'item', fp: 'x' })],
    [JSON.stringify({ type: 'item', fp: ANA, extra: 1 })]
  ])('refuses a header of %s', (headerText) => {
    expect(() => frameReader().push(raw(headerText, 0))).toThrow('bad-frame')
  })

  // The sender is asked about before a byte of what it sends is kept.
  it('refuses a frame nobody accepts once its header is in, before its body', () => {
    const seen: unknown[] = []
    const reader = frameReader((header) => {
      seen.push(header)
      return false
    })
    const sealed = JSON.stringify({ type: 'item', fp: ANA })
    expect(() => reader.push(raw(sealed, 1000))).toThrow('not-accepted')
    expect(seen).toEqual([{ type: 'item', fp: ANA }])
  })

  it('gives back what was written, with no body as null', () => {
    const reader = frameReader()
    expect(reader.push(encodeFrame({ type: 'item', fp: ANA }, Buffer.from('sealed')))).toEqual([
      { header: { type: 'item', fp: ANA }, body: Buffer.from('sealed') }
    ])
    expect(reader.push(encodeFrame({ type: 'add-reveal', nonce: NONCE }))).toEqual([
      { header: { type: 'add-reveal', nonce: NONCE }, body: null }
    ])
    expect(reader.push(encodeFrame({ type: 'item', fp: ANA }, Buffer.alloc(0)))).toEqual([
      { header: { type: 'item', fp: ANA }, body: null }
    ])
  })

  it('waits for a frame that arrives a byte at a time, and says it is mid-frame', () => {
    const reader = frameReader()
    const bytes = encodeFrame({ type: 'item', fp: ANA }, Buffer.from('sealed'))
    expect(reader.isMidFrame()).toBe(false)
    for (const byte of bytes.subarray(0, -1)) {
      expect(reader.push(Buffer.from([byte]))).toEqual([])
      expect(reader.isMidFrame()).toBe(true)
    }
    expect(reader.push(bytes.subarray(-1))).toEqual([
      { header: { type: 'item', fp: ANA }, body: Buffer.from('sealed') }
    ])
    expect(reader.isMidFrame()).toBe(false)
  })

  it('takes several frames from one chunk and keeps what is left over', () => {
    const reader = frameReader()
    const first = encodeFrame({ type: 'add-result', result: 'matched' })
    const second = encodeFrame({ type: 'item', fp: ANA }, Buffer.from('two'))
    const third = encodeFrame({ type: 'revoke-ack', sig: 'sig' })
    const frames = reader.push(Buffer.concat([first, second, third.subarray(0, 5)]))
    expect(frames.map((frame) => frame.header['type'])).toEqual(['add-result', 'item'])
    expect(frames[1]?.body?.toString()).toBe('two')
    expect(reader.isMidFrame()).toBe(true)
    expect(reader.push(third.subarray(5)).map((frame) => frame.header['type'])).toEqual([
      'revoke-ack'
    ])
  })

  it('hands over a body that is its own bytes, not a view of what arrived', () => {
    const chunk = encodeFrame({ type: 'item', fp: ANA }, Buffer.from('sealed'))
    const [frame] = frameReader().push(chunk)
    chunk.fill(0)
    expect(frame?.body?.toString()).toBe('sealed')
  })

  it('asks about every frame, and takes those accepted', () => {
    const reader = frameReader((header) => header['type'] === 'item')
    expect(reader.push(encodeFrame({ type: 'item', fp: ANA }, Buffer.from('x')))).toHaveLength(1)
    expect(() => reader.push(encodeFrame({ type: 'revoke-ack', sig: 'sig' }))).toThrow(
      'not-accepted'
    )
  })
})
