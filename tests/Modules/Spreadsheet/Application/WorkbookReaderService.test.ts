import { describe, expect, it } from 'vitest'
import type { ArchiveInflater } from '../../../../src/Modules/Spreadsheet/Application/Ports/ArchiveInflater'
import type { XmlScanner } from '../../../../src/Modules/Spreadsheet/Application/Ports/XmlScanner'
import { WorkbookReaderService } from '../../../../src/Modules/Spreadsheet/Application/WorkbookReaderService'
import type { XmlSink } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/XmlSink'
import { XlsxError } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { close, open, send, sendText } from '../Domain/Xlsx/xmlEvents'

type Script = (sink: XmlSink) => void

// An archive in memory: each part is a line of text that names the events to send.
class Workbench {
  public readonly offered: string[] = []
  public readonly scanned: string[] = []
  private readonly parts = new Map<string, string>()
  private readonly scripts = new Map<string, Script>()

  public part(name: string, script: Script, text = name): this {
    this.parts.set(name, text)
    this.scripts.set(text, script)
    return this
  }

  public reader(): WorkbookReaderService {
    return new WorkbookReaderService({ inflate: this.inflate }, { scan: this.scan })
  }

  private readonly inflate: ArchiveInflater['inflate'] = (_bytes, shouldInflate) => {
    const kept = [...this.parts].filter(([name, text]) => {
      this.offered.push(name)
      return shouldInflate({ name, packedSize: text.length, size: text.length })
    })
    return new Map(kept.map(([name, text]) => [name, new TextEncoder().encode(text)]))
  }

  private readonly scan: XmlScanner['scan'] = (xml, sink, subject) => {
    this.scanned.push(`${subject}: ${xml}`)
    this.scripts.get(xml)?.(sink)
  }
}

const oneSheet: Script = (sink) => {
  send(sink, 'sheet', { name: 'Budget', 'r:id': 'rId1' })
}

const relations: Script = (sink) => {
  send(sink, 'Relationship', { Id: 'rId1', Target: 'worksheets/sheet1.xml' })
}

const twoCells: Script = (sink) => {
  open(sink, 'row', { r: '1' })
  open(sink, 'c', { r: 'A1', t: 's' })
  sendText(sink, 'v', '0')
  close(sink, 'c')
  open(sink, 'c', { r: 'B1', s: '0' })
  sendText(sink, 'v', '0.5')
  close(sink, 'c')
  close(sink, 'row')
}

const workbench = (): Workbench =>
  new Workbench()
    .part('xl/workbook.xml', oneSheet)
    .part('xl/_rels/workbook.xml.rels', relations)
    .part('xl/worksheets/sheet1.xml', twoCells)

const BYTES = new Uint8Array(4)

const inflateMore: ArchiveInflater = {
  inflate: () => new Map([['xl/workbook.xml', new Uint8Array(50)]])
}

describe('WorkbookReaderService', () => {
  it('reads each sheet through its relationship, with shared strings and styles applied', () => {
    const bench = workbench()
      .part('xl/sharedStrings.xml', (sink) => {
        open(sink, 'si')
        sendText(sink, 't', 'Region')
        close(sink, 'si')
      })
      .part('xl/styles.xml', (sink) => {
        open(sink, 'cellXfs')
        send(sink, 'xf', { numFmtId: '9' })
        close(sink, 'cellXfs')
      })
    expect(bench.reader().parse(BYTES)).toEqual({
      sheets: [
        {
          name: 'Budget',
          isHidden: false,
          rows: [['Region', 0.5]],
          cells: [[0, 1, { display: '50%' }]],
          hiddenRows: []
        }
      ]
    })
    expect(bench.scanned).toEqual([
      'XML: xl/sharedStrings.xml',
      'XML: xl/_rels/workbook.xml.rels',
      'XML: xl/workbook.xml',
      'styles XML: xl/styles.xml',
      'sheet XML: xl/worksheets/sheet1.xml'
    ])
  })

  it('gives a sheet with no relationship or no part an empty grid', () => {
    const bench = new Workbench().part('xl/workbook.xml', (sink) => {
      send(sink, 'sheet', { name: 'A', 'r:id': 'rId1', state: 'hidden' })
      send(sink, 'sheet', { name: 'B', 'r:id': 'rId2' })
    })
    bench.part('xl/_rels/workbook.xml.rels', relations)
    const empty = { rows: [], cells: [], hiddenRows: [] }
    expect(bench.reader().parse(BYTES).sheets).toEqual([
      { name: 'A', isHidden: true, ...empty },
      { name: 'B', isHidden: false, ...empty }
    ])
  })

  it('counts dates from 1904 when the workbook says so', () => {
    const bench = workbench()
      .part('xl/workbook.xml', (sink) => {
        send(sink, 'workbookPr', { date1904: '1' })
        oneSheet(sink)
      })
      .part('xl/styles.xml', (sink) => {
        open(sink, 'cellXfs')
        send(sink, 'xf', { numFmtId: '14' })
        close(sink, 'cellXfs')
      })
    expect(bench.reader().parse(BYTES).sheets[0]?.cells).toEqual([
      [0, 1, { display: '1904-01-01', isTemporal: true }]
    ])
  })

  it('refuses a workbook with no workbook part, or an empty one', () => {
    const missing = new XlsxError('format', 'workbook.xml is missing')
    expect(() => new Workbench().reader().parse(BYTES)).toThrow(missing)
    expect(() =>
      new Workbench().part('xl/workbook.xml', oneSheet, '').reader().parse(BYTES)
    ).toThrow(missing)
  })

  it('refuses a DOCTYPE before the part is scanned', () => {
    const bench = workbench().part('xl/styles.xml', oneSheet, '<!DOCTYPE x>')
    expect(() => bench.reader().parse(BYTES)).toThrow(/DOCTYPE/)
    expect(bench.scanned.some((entry) => entry.startsWith('styles XML'))).toBe(false)
  })

  it('offers the policy only the parts a diff reads, and applies the limits it is given', () => {
    const bench = workbench().part('xl/vbaProject.bin', oneSheet, 'x'.repeat(5000))
    expect(bench.reader().parse(BYTES, { maxEntryBytes: 100 }).sheets).toHaveLength(1)
    expect(() => bench.reader().parse(BYTES, { maxEntryBytes: 10 })).toThrow(
      new XlsxError('bomb', 'an entry is too large to inflate')
    )
    expect(() => bench.reader().parse(BYTES, { maxInputBytes: 3 })).toThrow(
      new XlsxError('bomb', 'file exceeds the maximum .xlsx size')
    )
    expect(() => bench.reader().parse(BYTES, { maxCells: 1 })).toThrow(
      new XlsxError('bomb', 'sheet exceeds the maximum cell count')
    )
  })

  it('checks what was inflated, whatever the entries declared', () => {
    const reader = new WorkbookReaderService(inflateMore, { scan: (): void => undefined })
    expect(() => reader.parse(BYTES, { maxEntryBytes: 49 })).toThrow(
      new XlsxError('bomb', 'an inflated entry is too large')
    )
  })
})
