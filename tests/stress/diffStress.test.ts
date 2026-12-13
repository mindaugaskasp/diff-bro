// How big a file can get before parsing or diffing it hangs the app. Opt-in and machine-dependent:
//   STRESS=1 npx vitest run tests/stress/diffStress.test.ts
// Under vitest, not bare node: fflate's Uint8Array checks break in a raw ESM loader's realm.
// The DOM/Monaco viewing ceiling is measured in the Docker env, not here.
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { MAX_DIFF_LINES } from '../../src/Modules/Comparison/Domain/Patch/maxDiffLines'
import { toUnifiedDiff } from '../../src/Modules/Comparison/Domain/Patch/toUnifiedDiff'
import { parseXlsx as readXlsx } from '../../src/Modules/Spreadsheet/index'
import { alignRows } from '../../src/Modules/Spreadsheet/renderer'

type Workbook = ReturnType<typeof readXlsx>
type WireRows = NonNullable<Workbook['sheets'][number]['rows']>

interface Measured<TOut> {
  readonly millis: number
  readonly out: TOut
}

const isStressRun = Boolean(process.env['STRESS'])
const COLS = 12
const SLUGGISH_MS = 1_000
const HANG_MS = 3_000
const VERDICTS: readonly (readonly [number, string])[] = [
  [100, 'smooth'],
  [SLUGGISH_MS, 'ok'],
  [HANG_MS, 'sluggish']
]

function measure<TOut>(work: () => TOut): Measured<TOut> {
  const started = process.hrtime.bigint()
  const out = work()
  return { millis: Number(process.hrtime.bigint() - started) / 1e6, out }
}

const verdictFor = (millis: number): string =>
  VERDICTS.find(([ceiling]) => millis < ceiling)?.[1] ?? 'HANG'
const alignRight = (text: string | number, width: number): string => String(text).padStart(width)
const indices = (count: number): number[] => [...Array.from({ length: count }).keys()]

function cellXml(row: number, column: number, isChanged: boolean): string {
  const ref = String.fromCharCode(65 + column) + String(row)
  if (column === 0) return `<c r="${ref}" t="inlineStr"><is><t>row-${String(row)}</t></is></c>`
  const bump = isChanged && column === 3 ? 500 : 0
  return `<c r="${ref}"><v>${String(((row * 31 + column * 7) % 1000) + bump)}</v></c>`
}

function rowXml(row: number, isChanged: boolean): string {
  const cells = indices(COLS).map((column) => cellXml(row, column, isChanged))
  return `<row r="${String(row)}">${cells.join('')}</row>`
}

function sheetXml(rowCount: number, isChanged: (row: number) => boolean = () => false): string {
  const body = indices(rowCount)
    .map((index) => rowXml(index + 1, isChanged(index + 1)))
    .join('')
  return `<?xml version="1.0"?><worksheet><sheetData>${body}</sheetData></worksheet>`
}

// Every zip entry must be a Uint8Array: a raw string sends fflate's flatten into infinite recursion.
function buildXlsx(xml: string): Buffer {
  return Buffer.from(
    zipSync({
      'xl/workbook.xml': strToU8(
        '<workbook xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>'
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        '<Relationships><Relationship Id="rId1" ' +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
          'Target="worksheets/sheet1.xml"/></Relationships>'
      ),
      'xl/worksheets/sheet1.xml': strToU8(xml)
    })
  )
}

function firstSheetRows(workbook: Workbook): WireRows {
  const rows = workbook.sheets[0]?.rows
  if (!rows) throw new Error('the workbook parsed with no rows')
  return rows
}

describe.skipIf(!isStressRun)('spreadsheet stress — parse + align', () => {
  it('reports the size/latency curve and stays usable to ~10k rows', { timeout: 120_000 }, () => {
    const counts = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000]
    console.log(`\nSpreadsheet — ${String(COLS)} cols, ~5% rows changed`)
    console.log(
      'rows'.padEnd(9) +
        alignRight('MB', 8) +
        alignRight('parse', 8) +
        alignRight('align', 8) +
        alignRight('total', 8) +
        '  verdict'
    )
    let tenK = 0
    for (const rows of counts) {
      const left = buildXlsx(sheetXml(rows))
      const right = buildXlsx(sheetXml(rows, (row) => row % 20 === 0))
      const leftParse = measure(() => readXlsx(left, { maxCells: 5_000_000 }))
      const rightParse = measure(() => readXlsx(right, { maxCells: 5_000_000 }))
      const alignment = measure(() =>
        alignRows(firstSheetRows(leftParse.out), firstSheetRows(rightParse.out))
      )
      const totalMs = leftParse.millis + rightParse.millis + alignment.millis
      if (rows === 10_000) tenK = totalMs
      console.log(
        String(rows).padEnd(9) +
          alignRight((left.length / 1048576).toFixed(1), 8) +
          alignRight((leftParse.millis + rightParse.millis).toFixed(0), 8) +
          alignRight(alignment.millis.toFixed(0), 8) +
          alignRight(totalMs.toFixed(0), 8) +
          `  ${verdictFor(totalMs)}`
      )
    }
    expect(tenK).toBeLessThan(HANG_MS)
  })
})

const numberedLines = (count: number, prefix: string): string =>
  indices(count)
    .map((index) => `${prefix}${String(index)}`)
    .join('\n')

describe.skipIf(!isStressRun)('text stress — unified patch generator', () => {
  it('reports latency up to its line cap and refuses beyond it', () => {
    console.log(`\nText — unified patch (MAX_DIFF_LINES=${String(MAX_DIFF_LINES)})`)
    console.log('lines'.padEnd(9) + alignRight('ms', 8) + '  verdict')
    for (const lines of [1_000, 2_000, MAX_DIFF_LINES]) {
      const before = numberedLines(lines, 'line ')
      const after = before.replaceAll(/line 5\d\b/g, 'CHANGED')
      const patch = measure(() => toUnifiedDiff(before, after))
      console.log(
        String(lines).padEnd(9) +
          alignRight(patch.millis.toFixed(1), 8) +
          `  ${verdictFor(patch.millis)}`
      )
      expect(patch.out.ok).toBe(true)
    }
    // Past the cap the generator refuses rather than grinding: the app's text hang guard.
    const huge = numberedLines(MAX_DIFF_LINES + 1, 'l')
    expect(toUnifiedDiff(huge, huge + '\nx')).toEqual({ ok: false, error: 'too-large' })
    console.log('')
  })
})
