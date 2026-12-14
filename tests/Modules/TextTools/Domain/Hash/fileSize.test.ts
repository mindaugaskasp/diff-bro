import { describe, expect, it } from 'vitest'
import { fileSize } from '../../../../../src/Modules/TextTools/Domain/Hash/fileSize'

describe('fileSize', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [5 * 1024 ** 2, '5.0 MB'],
    [3 * 1024 ** 3, '3.0 GB'],
    [2 * 1024 ** 4, '2.0 TB'],
    [2048 * 1024 ** 4, '2048.0 TB']
  ])('says %d bytes as %j', (bytes, said) => {
    expect(fileSize(bytes)).toBe(said)
  })

  it.each([undefined, -1, Number.NaN, Infinity])('says nothing for %j', (bytes) => {
    expect(fileSize(bytes)).toBe('')
  })
})
