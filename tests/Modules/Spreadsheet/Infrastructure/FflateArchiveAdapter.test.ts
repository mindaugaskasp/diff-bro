import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import type { ArchiveEntry } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/InflationPolicy'
import { XlsxError } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { FflateArchiveAdapter } from '../../../../src/Modules/Spreadsheet/Infrastructure/FflateArchiveAdapter'

const ARCHIVE = zipSync({ 'a.xml': strToU8('A'.repeat(1000)), 'b.bin': strToU8('bbb') })

const adapter = new FflateArchiveAdapter()

describe('FflateArchiveAdapter', () => {
  it('offers every entry with its sizes, and inflates the ones admitted', () => {
    const offered: ArchiveEntry[] = []
    const parts = adapter.inflate(ARCHIVE, (entry) => {
      offered.push(entry)
      return entry.name === 'a.xml'
    })
    expect([...parts.keys()]).toEqual(['a.xml'])
    expect(parts.get('a.xml')).toHaveLength(1000)
    expect(offered.map((entry) => [entry.name, entry.size])).toEqual([
      ['a.xml', 1000],
      ['b.bin', 3]
    ])
    expect(offered[0]?.packedSize).toBeLessThan(100)
  })

  it('refuses bytes that are not an archive', () => {
    expect(() => adapter.inflate(strToU8('not a zip'), () => true)).toThrow(
      new XlsxError('unzip', 'not a readable .xlsx archive')
    )
  })
})
