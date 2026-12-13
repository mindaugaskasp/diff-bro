import { describe, expect, it } from 'vitest'
import { pathsFromBinaryPlist } from '../../../../src/Modules/Clipboard/Application/pathsFromBinaryPlist'

const plistOf = (body: string): Buffer => Buffer.from(`bplist00${body}`, 'latin1')

describe('pathsFromBinaryPlist', () => {
  it('skips a trailing length whose integer runs past the end', () => {
    expect(pathsFromBinaryPlist(plistOf('_\u0011\u0001'))).toEqual([])
  })

  it('reads a path that follows a string whose length is cut short', () => {
    expect(pathsFromBinaryPlist(plistOf('_\u0011T/abc'))).toEqual(['/abc'])
  })
})
