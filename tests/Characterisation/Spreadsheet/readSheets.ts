import { type ReaderLimits, type WireSheet, workbookFrom } from './subject'
import { type Parts, type StyleCodes, stylesXml, xlsxWithSheet } from './xlsxParts'

export function sheetsOf(bytes: Uint8Array, limits: ReaderLimits = {}): readonly WireSheet[] {
  const outcome = workbookFrom(bytes, limits)
  if (!outcome.ok) throw new Error(`refused: ${outcome.code} ${outcome.message}`)
  return outcome.sheets
}

export function firstSheetOf(bytes: Uint8Array, limits: ReaderLimits = {}): WireSheet {
  const [sheet] = sheetsOf(bytes, limits)
  if (!sheet) throw new Error('the workbook has no sheet')
  return sheet
}

// The sample workbook's one sheet, with these rows.
export function sheetWith(body: string, overrides: Parts = {}): WireSheet {
  return firstSheetOf(xlsxWithSheet(body, overrides))
}

const cell = (ref: string, inner: string, attributes = ''): string =>
  `<c r="${ref}"${attributes}>${inner}</c>`

export const row = (number: number, cells: string): string =>
  `<row r="${String(number)}">${cells}</row>`

export const numberCell = (ref: string, text: string, attributes = ''): string =>
  cell(ref, `<v>${text}</v>`, attributes)

export const formulaCell = (ref: string, formula: string, cached = '1'): string =>
  cell(ref, `<f>${formula}</f><v>${cached}</v>`)

// The extras of a sheet whose A1 holds this number under this format code.
export function extrasUnderFormat(serial: string, code: string, properties = ''): unknown {
  const styles: StyleCodes = { custom: [code], formatIds: [164] }
  const overrides: Record<string, string> = { 'xl/styles.xml': stylesXml(styles) }
  if (properties) {
    overrides['xl/workbook.xml'] =
      `<workbook xmlns:r="r">${properties}<sheets>` +
      '<sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>'
  }
  return sheetWith(row(1, numberCell('A1', serial, ' s="0"')), overrides)['cells']
}

// The extras of a sheet whose A1 holds this number under this built-in format id.
export function builtin(serial: string, formatId: number): unknown {
  const styles: StyleCodes = { custom: [], formatIds: [formatId] }
  return sheetWith(row(1, numberCell('A1', serial, ' s="0"')), {
    'xl/styles.xml': stylesXml(styles)
  })['cells']
}

// The formula extras of a one-cell sheet: where the cell sits decides the R1C1 form.
export function formulaExtras(ref: string, formula: string): unknown {
  const rowNumber = Number(/\d+$/.exec(ref)?.[0] ?? '1')
  const [extra] = sheetCells(row(rowNumber, formulaCell(ref, formula)))
  return extra?.[2]
}

export function sheetCells(body: string): readonly (readonly unknown[])[] {
  const cells: unknown = sheetWith(body)['cells']
  if (!Array.isArray(cells)) throw new Error('the sheet carries no cells array')
  return cells.map((entry: unknown): readonly unknown[] => (Array.isArray(entry) ? entry : []))
}
