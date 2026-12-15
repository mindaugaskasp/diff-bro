import { strToU8, zipSync } from 'fflate'

const XML = '<?xml version="1.0" encoding="UTF-8"?>'
const SHEET_RELATION =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet'

export type Parts = Readonly<Record<string, string>>

export const upTo = (count: number): number[] =>
  Array.from({ length: count }, (_cell, index) => index)

export interface StyleCodes {
  readonly custom: readonly string[]
  readonly formatIds: readonly number[]
}

// A real .xlsx archive built in memory, so every case goes through the unzip path.
export function xlsxOf(parts: Parts): Uint8Array {
  const files = Object.fromEntries(
    Object.entries(parts).map(([name, text]) => [name, strToU8(text)])
  )
  return zipSync(files)
}

export function workbookXml(sheetNames: readonly string[], properties = ''): string {
  const sheets = sheetNames
    .map(
      (name, index) =>
        `<sheet name="${name}" sheetId="${String(index + 1)}" r:id="rId${String(index + 1)}"/>`
    )
    .join('')
  return `${XML}<workbook xmlns:r="r">${properties}<sheets>${sheets}</sheets></workbook>`
}

export function relsXml(targets: readonly string[]): string {
  const relations = targets
    .map(
      (target, index) =>
        `<Relationship Id="rId${String(index + 1)}" Type="${SHEET_RELATION}" Target="${target}"/>`
    )
    .join('')
  return `${XML}<Relationships>${relations}</Relationships>`
}

export function sharedStringsXml(texts: readonly string[]): string {
  return `${XML}<sst>${texts.map((text) => `<si><t>${text}</t></si>`).join('')}</sst>`
}

export function sheetXml(body: string): string {
  return `${XML}<worksheet><sheetData>${body}</sheetData></worksheet>`
}

export function stylesXml(codes: StyleCodes): string {
  const custom = codes.custom
    .map((code, index) => `<numFmt numFmtId="${String(164 + index)}" formatCode="${code}"/>`)
    .join('')
  const cellFormats = codes.formatIds
    .map((id) => `<xf numFmtId="${String(id)}" applyNumberFormat="1"/>`)
    .join('')
  return (
    `${XML}<styleSheet><numFmts>${custom}</numFmts>` +
    '<cellStyleXfs><xf numFmtId="14"/></cellStyleXfs>' +
    `<cellXfs>${cellFormats}</cellXfs>` +
    '<dxfs><dxf><numFmt numFmtId="164" formatCode="0.000%"/></dxf></dxfs></styleSheet>'
  )
}

export const DOCTYPE = `${XML}<!DOCTYPE x [<!ENTITY a "boom">]>`

// One sheet named Budget: two shared strings, a number, and a formula cell.
export function sampleParts(overrides: Parts = {}): Parts {
  return {
    'xl/workbook.xml': workbookXml(['Budget']),
    'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet1.xml']),
    'xl/sharedStrings.xml': sharedStringsXml(['Region', 'North']),
    'xl/worksheets/sheet1.xml': sheetXml(
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>100</v></c></row>' +
        '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><f>B1+50</f><v>150</v></c></row>'
    ),
    ...overrides
  }
}

export function sampleXlsx(overrides: Parts = {}): Uint8Array {
  return xlsxOf(sampleParts(overrides))
}

// The sample workbook with its one sheet's rows replaced.
export function xlsxWithSheet(body: string, overrides: Parts = {}): Uint8Array {
  return sampleXlsx({ 'xl/worksheets/sheet1.xml': sheetXml(body), ...overrides })
}
