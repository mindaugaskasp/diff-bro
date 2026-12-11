import { describe, expect, it } from 'vitest'
import { pathsFromHdrop } from '../../../../src/Modules/Clipboard/Application/pathsFromHdrop'

function drop(offset: number, wide: number, tail: Buffer): Buffer {
  const head = Buffer.alloc(20)
  head.writeUInt32LE(offset, 0)
  head.writeUInt32LE(wide, 16)
  return Buffer.concat([head, tail])
}

const WIDE = Buffer.from('C:\\a.txt\0\0', 'utf16le')

describe('pathsFromHdrop', () => {
  it('reads nothing from a header with no room for a path after it', () => {
    expect(pathsFromHdrop(drop(20, 1, Buffer.alloc(0)))).toEqual([])
    expect(pathsFromHdrop(Buffer.alloc(19))).toEqual([])
  })

  it('refuses an offset inside the header or at the end of the buffer', () => {
    expect(pathsFromHdrop(drop(19, 1, WIDE))).toEqual([])
    expect(pathsFromHdrop(drop(20 + WIDE.length, 1, WIDE))).toEqual([])
  })

  it('reads from the offset, wherever past the header it points', () => {
    expect(pathsFromHdrop(drop(20, 1, WIDE))).toEqual(['C:\\a.txt'])
    expect(pathsFromHdrop(drop(24, 1, Buffer.concat([Buffer.alloc(4), WIDE])))).toEqual([
      'C:\\a.txt'
    ])
  })

  it('reads any non-zero wide flag as UTF-16, and zero as one byte to a character', () => {
    expect(pathsFromHdrop(drop(20, 2, WIDE))).toEqual(['C:\\a.txt'])
    expect(pathsFromHdrop(drop(20, 0, Buffer.from('C:\\a.txt\0\0', 'latin1')))).toEqual([
      'C:\\a.txt'
    ])
  })

  it('keeps a drive path with either slash and a UNC path, trimmed, and nothing else', () => {
    const paths = [
      '  C:/a.txt ',
      'D:\\b.txt',
      '\\\\host\\share',
      'C:relative',
      '\\single',
      'CD:\\x'
    ]
    expect(pathsFromHdrop(drop(20, 1, Buffer.from(`${paths.join('\0')}\0\0`, 'utf16le')))).toEqual([
      'C:/a.txt',
      'D:\\b.txt',
      '\\\\host\\share'
    ])
  })
})
