import chardet from 'chardet'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeText } from '../../../../src/Modules/Comparison/Infrastructure/decodeText'

const SAMPLE_BYTES = 64 * 1024

afterEach(() => {
  vi.restoreAllMocks()
})

describe('decodeText', () => {
  it('reads valid UTF-8 as UTF-8 without asking the detector', () => {
    const detect = vi.spyOn(chardet, 'detect')
    const text = 'const a = 1\nconst b = "héllo"\n'.repeat(5000)
    expect(decodeText(Buffer.from(text))).toEqual({ content: text, encoding: 'UTF-8' })
    expect(detect).not.toHaveBeenCalled()
  })

  it('strips the byte order mark on the fast path', () => {
    const marked = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('plain\n')])
    expect(decodeText(marked)).toEqual({ content: 'plain\n', encoding: 'UTF-8' })
  })

  it('guesses a legacy encoding from the head of the file, and decodes all of it', () => {
    const detect = vi.spyOn(chardet, 'detect')
    const line = Buffer.from([
      0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x2c, 0x20, 0xec, 0xe8, 0xf0, 0x0a
    ])
    const bytes = Buffer.concat(Array.from({ length: 20_000 }, () => line))
    const decoded = decodeText(bytes)
    expect(decoded.encoding).toBe('windows-1251')
    expect(decoded.content.startsWith('Привет, мир\n')).toBe(true)
    expect(decoded.content.length).toBe(bytes.length)
    expect(detect.mock.calls.map(([sample]) => sample.length)).toEqual([SAMPLE_BYTES])
  })

  it('leaves seven-bit escape encodings to the detector', () => {
    const detect = vi.spyOn(chardet, 'detect')
    const shifted = Buffer.from('\u001b$B$3$s$K$A$O\u001b(B\n', 'latin1')
    decodeText(shifted)
    expect(detect).toHaveBeenCalledOnce()
  })

  it('names an empty file ASCII, as the detector does', () => {
    expect(decodeText(Buffer.alloc(0))).toEqual({ content: '', encoding: 'ASCII' })
  })
})
