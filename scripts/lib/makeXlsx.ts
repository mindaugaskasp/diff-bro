import { strToU8, zipSync } from 'fflate'

// Inline strings only, no styles: the app's own parser is the contract, not OOXML.

type SheetCell = string | number

export interface Sheet {
  readonly name: string
  readonly rows: readonly (readonly SheetCell[])[]
}

interface SheetRef {
  readonly name: string
  readonly rid: string
  readonly path: string
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const SPREADSHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const PACKAGE_RELS_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const OFFICE_RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const OOXML_TYPE = 'application/vnd.openxmlformats'

const ESCAPES: Readonly<Record<string, string>> = {
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  "'": '&apos;',
  '"': '&quot;'
}

const escapedXml = (text: SheetCell): string =>
  String(text).replace(/[<>&'"]/g, (char) => ESCAPES[char] ?? char)

function columnLetters(index: number): string {
  let letters = ''
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26))
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters
  return letters
}

function cellXml(rowIndex: number, columnIndex: number, cell: SheetCell): string {
  const ref = `${columnLetters(columnIndex)}${String(rowIndex + 1)}`
  if (cell === '') return ''
  if (typeof cell === 'number') return `<c r="${ref}"><v>${String(cell)}</v></c>`
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapedXml(cell)}</t></is></c>`
}

function sheetXml(rows: Sheet['rows']): string {
  const body = rows
    .map(
      (row, rowIndex) =>
        `<row r="${String(rowIndex + 1)}">${row.map((cell, column) => cellXml(rowIndex, column, cell)).join('')}</row>`
    )
    .join('')
  return `${XML_HEAD}<worksheet xmlns="${SPREADSHEET_NS}"><sheetData>${body}</sheetData></worksheet>`
}

const contentTypes = (refs: readonly SheetRef[]): string =>
  `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${OOXML_TYPE}-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${OOXML_TYPE}-officedocument.spreadsheetml.sheet.main+xml"/>${refs
    .map(
      (ref) =>
        `<Override PartName="/xl/${ref.path}" ContentType="${OOXML_TYPE}-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('')}</Types>`

const packageRels = (): string =>
  `${XML_HEAD}<Relationships xmlns="${PACKAGE_RELS_NS}"><Relationship Id="rId1" Type="${OFFICE_RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`

const workbook = (refs: readonly SheetRef[]): string =>
  `${XML_HEAD}<workbook xmlns="${SPREADSHEET_NS}" xmlns:r="${OFFICE_RELS}"><sheets>${refs
    .map(
      (ref, index) =>
        `<sheet name="${escapedXml(ref.name)}" sheetId="${String(index + 1)}" r:id="${ref.rid}"/>`
    )
    .join('')}</sheets></workbook>`

const workbookRels = (refs: readonly SheetRef[]): string =>
  `${XML_HEAD}<Relationships xmlns="${PACKAGE_RELS_NS}">${refs
    .map(
      (ref) =>
        `<Relationship Id="${ref.rid}" Type="${OFFICE_RELS}/worksheet" Target="${ref.path}"/>`
    )
    .join('')}</Relationships>`

export function makeXlsx(sheets: readonly Sheet[]): Uint8Array {
  const refs = sheets.map((sheet, index) => ({
    name: sheet.name,
    rid: `rId${String(index + 1)}`,
    path: `worksheets/sheet${String(index + 1)}.xml`
  }))
  const parts: Record<string, string> = {
    '[Content_Types].xml': contentTypes(refs),
    '_rels/.rels': packageRels(),
    'xl/workbook.xml': workbook(refs),
    'xl/_rels/workbook.xml.rels': workbookRels(refs)
  }
  for (const [index, sheet] of sheets.entries())
    parts[`xl/worksheets/sheet${String(index + 1)}.xml`] = sheetXml(sheet.rows)
  return zipSync(
    Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, strToU8(xml)]))
  )
}
