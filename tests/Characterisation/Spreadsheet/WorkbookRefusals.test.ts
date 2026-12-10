import { describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { type ReadOutcome, type ReaderLimits, workbookFrom } from './subject'
import {
  DOCTYPE,
  type Parts,
  relsXml,
  sampleParts,
  sampleXlsx,
  sheetXml,
  upTo,
  workbookXml,
  xlsxOf,
  xlsxWithSheet
} from './xlsxParts'

function refusal(bytes: Uint8Array, limits: ReaderLimits = {}): { code: string; message: string } {
  const outcome: ReadOutcome = workbookFrom(bytes, limits)
  if (outcome.ok) throw new Error('the workbook was read, not refused')
  return { code: outcome.code, message: outcome.message }
}

const withPart = (name: string, text: string): Uint8Array => sampleXlsx({ [name]: text })

const cellRows = (count: number): string =>
  upTo(count)
    .map((index) => `<row><c r="A${String(index + 1)}"><v>${String(index)}</v></c></row>`)
    .join('')

describe('a file that is not a workbook', () => {
  it('refuses bytes that are not a zip archive', () => {
    expect(refusal(strToU8('not a zip at all'))).toEqual({
      code: 'unzip',
      message: 'not a readable .xlsx archive'
    })
  })

  it('refuses an empty file', () => {
    expect(refusal(new Uint8Array(0)).code).toBe('unzip')
  })

  it('refuses an archive with no workbook part', () => {
    const rest: Parts = Object.fromEntries(
      Object.entries(sampleParts()).filter(([name]) => name !== 'xl/workbook.xml')
    )
    expect(refusal(xlsxOf(rest))).toEqual({ code: 'format', message: 'workbook.xml is missing' })
  })

  it('refuses an archive whose workbook part is empty', () => {
    expect(refusal(withPart('xl/workbook.xml', ''))).toEqual({
      code: 'format',
      message: 'workbook.xml is missing'
    })
  })
})

describe('a DOCTYPE declaration', () => {
  const message = 'XML DOCTYPE declarations are not allowed in .xlsx'

  it.each([
    ['the workbook', 'xl/workbook.xml', `${DOCTYPE}<workbook/>`],
    ['the relationships', 'xl/_rels/workbook.xml.rels', `${DOCTYPE}<Relationships/>`],
    ['the shared strings', 'xl/sharedStrings.xml', `${DOCTYPE}<sst><si><t>x</t></si></sst>`],
    ['the styles', 'xl/styles.xml', `${DOCTYPE}<styleSheet/>`],
    ['a worksheet', 'xl/worksheets/sheet1.xml', `${DOCTYPE}<worksheet/>`]
  ])('refuses one in %s', (_part, name, text) => {
    expect(refusal(withPart(name, text))).toEqual({ code: 'doctype', message })
  })

  it('refuses one whatever its letter case', () => {
    const text = '<!doctype x><sst><si><t>x</t></si></sst>'
    expect(refusal(withPart('xl/sharedStrings.xml', text)).code).toBe('doctype')
  })
})

describe('malformed XML', () => {
  it.each([
    ['the workbook', 'xl/workbook.xml', 'malformed XML: '],
    ['the relationships', 'xl/_rels/workbook.xml.rels', 'malformed XML: '],
    ['the shared strings', 'xl/sharedStrings.xml', 'malformed XML: '],
    ['the styles', 'xl/styles.xml', 'malformed styles XML: '],
    ['a worksheet', 'xl/worksheets/sheet1.xml', 'malformed sheet XML: ']
  ])('refuses it in %s', (_part, name, prefix) => {
    const { code, message } = refusal(withPart(name, '<open><unclosed attr="x></open>'))
    expect(code).toBe('parse')
    expect(message.startsWith(prefix)).toBe(true)
    expect(message.length).toBeGreaterThan(prefix.length)
  })
})

describe('decompression bombs', () => {
  it('refuses a file over the input ceiling', () => {
    expect(refusal(sampleXlsx(), { maxInputBytes: 5 })).toEqual({
      code: 'bomb',
      message: 'file exceeds the maximum .xlsx size'
    })
  })

  it('reads a file exactly at the input ceiling', () => {
    const bytes = sampleXlsx()
    expect(workbookFrom(bytes, { maxInputBytes: bytes.length }).ok).toBe(true)
    expect(refusal(bytes, { maxInputBytes: bytes.length - 1 }).code).toBe('bomb')
  })

  it('refuses an entry whose declared size is over the per-entry ceiling', () => {
    expect(refusal(sampleXlsx(), { maxEntryBytes: 5 })).toEqual({
      code: 'bomb',
      message: 'an entry is too large to inflate'
    })
  })

  it('refuses an archive that inflates past the total ceiling', () => {
    expect(refusal(sampleXlsx(), { maxTotalBytes: 10 })).toEqual({
      code: 'bomb',
      message: 'the archive inflates to too much data'
    })
  })

  it('reads an archive exactly at the per-entry and total ceilings', () => {
    const parts = sampleParts()
    const sizes = Object.values(parts).map((text) => strToU8(text).length)
    const total = sizes.reduce((sum, size) => sum + size, 0)
    const largest = Math.max(...sizes)
    const bytes = xlsxOf(parts)
    expect(workbookFrom(bytes, { maxTotalBytes: total, maxEntryBytes: largest }).ok).toBe(true)
    expect(refusal(bytes, { maxTotalBytes: total - 1 }).code).toBe('bomb')
    expect(refusal(bytes, { maxEntryBytes: largest - 1 }).code).toBe('bomb')
  })

  it('refuses an entry with a suspicious compression ratio', () => {
    const padding = `<row><c r="A1" t="inlineStr"><is><t>${'A'.repeat(200_000)}</t></is></c></row>`
    expect(refusal(xlsxWithSheet(padding), { maxRatio: 50 })).toEqual({
      code: 'bomb',
      message: 'an entry has a suspicious compression ratio'
    })
  })

  it('refuses a thousandfold entry under the limits it has by default', () => {
    const padding = `<row><c r="A1" t="inlineStr"><is><t>${'A'.repeat(3_000_000)}</t></is></c></row>`
    expect(refusal(xlsxWithSheet(padding)).message).toBe(
      'an entry has a suspicious compression ratio'
    )
  })

  it('reads the same archive under a ratio ceiling it stays below', () => {
    expect(workbookFrom(sampleXlsx(), { maxRatio: 500 }).ok).toBe(true)
  })

  it('does not weigh the parts it never inflates', () => {
    const bytes = sampleXlsx({
      'xl/vbaProject.bin': 'B'.repeat(400_000),
      'xl/media/image1.png': 'C'.repeat(400_000),
      'xl/externalLinks/externalLink1.xml': `<externalLink>${'D'.repeat(400_000)}</externalLink>`,
      'backup/xl/workbook.xml': 'E'.repeat(400_000),
      'xl/workbook.xml.bak': 'F'.repeat(400_000),
      'xl/worksheets/sheetX.xml': 'G'.repeat(400_000)
    })
    expect(workbookFrom(bytes, { maxRatio: 50, maxEntryBytes: 10_000 }).ok).toBe(true)
  })

  it('refuses a stored archive whose bytes are not the size its header claims', () => {
    const archive = zipSync({ 'xl/workbook.xml': strToU8(workbookXml(['S'])) }, { level: 0 })
    expect(refusal(archive.subarray(0, archive.length - 40)).code).toBe('unzip')
  })
})

describe('the cell budget', () => {
  it('refuses a sheet over its cell ceiling', () => {
    expect(refusal(xlsxWithSheet(cellRows(20)), { maxCells: 5 })).toEqual({
      code: 'bomb',
      message: 'sheet exceeds the maximum cell count'
    })
  })

  it('reads a sheet exactly at its cell ceiling', () => {
    expect(workbookFrom(xlsxWithSheet(cellRows(5)), { maxCells: 5 }).ok).toBe(true)
    expect(refusal(xlsxWithSheet(cellRows(6)), { maxCells: 5 }).code).toBe('bomb')
  })

  it('counts each sheet against the ceiling on its own', () => {
    const bytes = xlsxOf({
      'xl/workbook.xml': workbookXml(['One', 'Two']),
      'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet1.xml', 'worksheets/sheet2.xml']),
      'xl/worksheets/sheet1.xml': sheetXml(cellRows(4)),
      'xl/worksheets/sheet2.xml': sheetXml(cellRows(4))
    })
    expect(workbookFrom(bytes, { maxCells: 5 }).ok).toBe(true)
  })
})

describe('hostile names', () => {
  it('leaves Object.prototype alone when a relationship id is __proto__', () => {
    const bytes = xlsxOf({
      'xl/workbook.xml':
        '<workbook xmlns:r="r"><sheets>' +
        '<sheet name="__proto__" sheetId="1" r:id="__proto__"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="__proto__" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>',
      'xl/worksheets/sheet1.xml': sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>')
    })
    const outcome = workbookFrom(bytes)
    expect(outcome).toMatchObject({ ok: true, sheets: [{ name: '__proto__', rows: [[1]] }] })
    expect(Reflect.get({}, 'polluted')).toBeUndefined()
    expect(Object.getPrototypeOf({})).toBe(Object.prototype)
  })
})
