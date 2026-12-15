import { describe, expect, it } from 'vitest'
import { firstSheetOf, numberCell, row, sheetWith, sheetsOf } from './readSheets'
import {
  relsXml,
  sampleXlsx,
  sharedStringsXml,
  sheetXml,
  upTo,
  workbookXml,
  xlsxOf
} from './xlsxParts'

const hiddenSheets = (state: string): unknown =>
  sheetsOf(
    sampleXlsx({
      'xl/workbook.xml':
        '<workbook xmlns:r="r"><sheets>' +
        `<sheet name="S" sheetId="1" state="${state}" r:id="rId1"/></sheets></workbook>`
    })
  )[0]?.['hidden']

const strings = (xml: string, count: number): unknown =>
  sheetWith(
    row(
      1,
      upTo(count)
        .map((index) => numberCell(`${String.fromCharCode(65 + index)}1`, String(index), ' t="s"'))
        .join('')
    ),
    { 'xl/sharedStrings.xml': xml }
  ).rows[0]

const values = (cells: string): unknown => sheetWith(row(1, cells)).rows[0]

describe('reading a workbook', () => {
  it('reads shared strings, numbers and the cached value of a formula', () => {
    const sheets = sheetsOf(sampleXlsx())
    expect(sheets).toHaveLength(1)
    expect(sheets[0]).toMatchObject({
      name: 'Budget',
      hidden: false,
      hiddenRows: [],
      rows: [
        ['Region', 100],
        ['North', 150]
      ]
    })
  })

  it('answers with exactly the fields a sheet carries', () => {
    expect(Object.keys(firstSheetOf(sampleXlsx())).toSorted()).toEqual([
      'cells',
      'hidden',
      'hiddenRows',
      'name',
      'rows'
    ])
  })

  it('reads a workbook handed over as a Node Buffer', () => {
    expect(sheetsOf(Buffer.from(sampleXlsx()))[0]?.rows).toEqual([
      ['Region', 100],
      ['North', 150]
    ])
  })

  it('pairs each sheet with its part through the relationships, in workbook order', () => {
    const bytes = xlsxOf({
      'xl/workbook.xml': workbookXml(['First', 'Second']),
      'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet2.xml', 'worksheets/sheet1.xml']),
      'xl/sharedStrings.xml': sharedStringsXml(['a', 'b']),
      'xl/worksheets/sheet1.xml': sheetXml('<row r="1"><c r="A1" t="s"><v>1</v></c></row>'),
      'xl/worksheets/sheet2.xml': sheetXml('<row r="1"><c r="A1" t="s"><v>0</v></c></row>')
    })
    expect(sheetsOf(bytes).map((sheet) => [sheet.name, sheet.rows])).toEqual([
      ['First', [['a']]],
      ['Second', [['b']]]
    ])
  })

  it('follows a relationship target written from the package root', () => {
    const bytes = sampleXlsx({
      'xl/_rels/workbook.xml.rels': relsXml(['/xl/worksheets/sheet1.xml'])
    })
    expect(firstSheetOf(bytes).rows).toHaveLength(2)
  })

  it('reads the relationship id under either spelling of r:id', () => {
    const bytes = sampleXlsx({
      'xl/workbook.xml':
        '<workbook><sheets><sheet name="Cased" sheetId="1" r:Id="rId1"/></sheets></workbook>'
    })
    expect(firstSheetOf(bytes)).toMatchObject({
      name: 'Cased',
      rows: [
        ['Region', 100],
        ['North', 150]
      ]
    })
  })

  it('gives a sheet with no relationship, or a missing part, no rows', () => {
    const empty = { rows: [], cells: [], hiddenRows: [] }
    const noRelationship = sampleXlsx({ 'xl/_rels/workbook.xml.rels': relsXml([]) })
    expect(firstSheetOf(noRelationship)).toMatchObject({ name: 'Budget', ...empty })
    const noPart = sampleXlsx({ 'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet9.xml']) })
    expect(firstSheetOf(noPart)).toMatchObject(empty)
    const noRelsPart = xlsxOf({ 'xl/workbook.xml': workbookXml(['Lonely']) })
    expect(firstSheetOf(noRelsPart)).toMatchObject({ name: 'Lonely', ...empty })
  })

  it('keeps a relationship when a later one repeats its id without a target', () => {
    const bytes = sampleXlsx({
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId1"/></Relationships>'
    })
    expect(firstSheetOf(bytes).rows).toHaveLength(2)
  })

  it('reads a worksheet part numbered past nine', () => {
    const bytes = sampleXlsx({
      'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet12.xml']),
      'xl/worksheets/sheet12.xml': sheetXml('<row r="1"><c r="A1"><v>12</v></c></row>')
    })
    expect(firstSheetOf(bytes).rows).toEqual([[12]])
  })

  it('ignores a relationship that lacks its id or its target', () => {
    const bytes = sampleXlsx({
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="rId1"/><Relationship Target="worksheets/sheet1.xml"/>' +
        '<Other Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'
    })
    expect(firstSheetOf(bytes).rows).toEqual([])
  })

  it('decodes entities in a sheet name', () => {
    const bytes = sampleXlsx({ 'xl/workbook.xml': workbookXml(['P&amp;L &lt;2025&gt;']) })
    expect(firstSheetOf(bytes).name).toBe('P&L <2025>')
  })

  it('names a sheet with no name attribute with the empty string', () => {
    const bytes = sampleXlsx({
      'xl/workbook.xml': '<workbook><sheets><sheet sheetId="1" r:id="rId1"/></sheets></workbook>'
    })
    expect(firstSheetOf(bytes).name).toBe('')
  })

  it('reads a workbook with no sheets as an empty list', () => {
    expect(sheetsOf(sampleXlsx({ 'xl/workbook.xml': workbookXml([]) }))).toEqual([])
  })

  it('reads only the parts a value diff needs', () => {
    const bytes = sampleXlsx({
      'xl/worksheets/_rels/sheet1.xml.rels': 'not xml at all <',
      'xl/theme/theme1.xml': '<!DOCTYPE x><theme/>',
      'xl/vbaProject.bin': 'MZ not really vba',
      'xl/worksheets/sheetA.xml': '<!DOCTYPE x>',
      'docProps/core.xml': '<!DOCTYPE x>'
    })
    expect(firstSheetOf(bytes).rows[0]).toEqual(['Region', 100])
  })
})

describe('hidden sheets and rows', () => {
  it('reports a hidden and a very hidden sheet, and nothing else, as hidden', () => {
    expect(hiddenSheets('hidden')).toBe(true)
    expect(hiddenSheets('veryHidden')).toBe(true)
    expect(hiddenSheets('visible')).toBe(false)
    expect(hiddenSheets('')).toBe(false)
  })

  it('lists hidden rows by their position in the sheet', () => {
    const sheet = sheetWith(
      row(1, numberCell('A1', '1')) +
        '<row r="2" hidden="1"><c r="A2"><v>2</v></c></row>' +
        '<row r="3" hidden="0"><c r="A3"><v>3</v></c></row>' +
        '<row r="9" hidden="true"><c r="A9"><v>4</v></c></row>'
    )
    expect(sheet['hiddenRows']).toEqual([1, 3])
    expect(sheet.rows).toEqual([[1], [2], [3], [4]])
  })
})

describe('shared strings', () => {
  it('joins rich-text runs and skips phonetic ones', () => {
    const xml =
      '<sst><si><r><t>Net </t></r><r><t>income</t></r></si>' +
      '<si><t>東京</t><rPh><t>トウキョウ</t></rPh><phoneticPr/></si></sst>'
    expect(strings(xml, 2)).toEqual(['Net income', '東京'])
  })

  it('decodes entities and keeps an empty entry in its place', () => {
    const xml = '<sst><si><t>a &amp; b</t></si><si/><si><t></t></si><si><t>&lt;c&gt;</t></si></sst>'
    expect(strings(xml, 4)).toEqual(['a & b', '', '', '<c>'])
  })

  it('ignores text outside a t element', () => {
    expect(strings('<sst><si>stray<t>kept</t>stray</si></sst>', 1)).toEqual(['kept'])
  })

  it('reads the entries that follow a phonetic run', () => {
    const xml =
      '<sst><si><t>東京</t><rPh><t>トウキョウ</t></rPh><t> station</t></si>' +
      '<si><t>after</t></si></sst>'
    expect(strings(xml, 2)).toEqual(['東京 station', 'after'])
  })

  it('reads an index outside the table as an empty cell', () => {
    const cells = ['5', '-1', 'x', '1.9']
      .map((text, index) => numberCell(`${String.fromCharCode(65 + index)}1`, text, ' t="s"'))
      .join('')
    expect(sheetWith(row(1, cells)).rows[0]).toEqual(['', '', '', 'North'])
  })

  it('reads a workbook that has no shared strings part', () => {
    const bytes = xlsxOf({
      'xl/workbook.xml': workbookXml(['S']),
      'xl/_rels/workbook.xml.rels': relsXml(['worksheets/sheet1.xml']),
      'xl/worksheets/sheet1.xml': sheetXml(
        '<row r="1"><c r="A1"><v>42</v></c><c r="B1" t="s"><v>0</v></c></row>'
      )
    })
    expect(firstSheetOf(bytes).rows).toEqual([[42, '']])
  })
})

describe('cell values', () => {
  it('reads inline strings, booleans and leaves a gap as null', () => {
    expect(
      values(
        '<c r="A1" t="inlineStr"><is><t>Hi &amp; bye</t></is></c>' +
          '<c r="C1" t="b"><v>1</v></c><c r="D1" t="b"><v>0</v></c>'
      )
    ).toEqual(['Hi & bye', null, true, false])
  })

  it('reads numbers as numbers and anything else as written', () => {
    expect(
      values(
        numberCell('A1', '3.5') +
          numberCell('B1', '-2e3') +
          numberCell('C1', 'abc') +
          numberCell('D1', '') +
          '<c r="E1"/>' +
          numberCell('F1', 'Infinity') +
          numberCell('G1', '0')
      )
    ).toEqual([3.5, -2000, 'abc', '', '', 'Infinity', 0])
  })

  it('reads a formula string and an error as their cached text', () => {
    expect(
      values(numberCell('A1', 'total', ' t="str"') + numberCell('B1', '#DIV/0!', ' t="e"'))
    ).toEqual(['total', '#DIV/0!'])
  })

  it('keeps the text of a v element as written, entities and all', () => {
    expect(values(numberCell('A1', 'a &amp; b', ' t="str"'))).toEqual(['a &amp; b'])
  })

  it('reads inline text only inside an inline string cell', () => {
    expect(values('<c r="A1"><is><t>ignored</t></is><v>7</v></c>')).toEqual([7])
  })

  it('reads inline text only inside its t element', () => {
    const cell = '<c r="A1" t="inlineStr"><is>stray<t>kept</t>stray<r>stray</r></is></c>'
    expect(values(cell)).toEqual(['kept'])
  })

  it('reads a value only inside its v element', () => {
    expect(values('<c r="A1" t="str">stray<v>kept</v>stray</c>')).toEqual(['kept'])
  })

  it('places cells by their column letters, past Z', () => {
    const cells = values(numberCell('B1', '1') + numberCell('AA1', '2') + numberCell('AB1', '3'))
    expect(cells).toHaveLength(28)
    expect(cells).toMatchObject({ 0: null, 1: 1, 25: null, 26: 2, 27: 3 })
  })

  it('drops a cell whose reference names no column', () => {
    expect(values('<c r="12"><v>1</v></c><c><v>2</v></c>' + numberCell('A1', '3'))).toEqual([3])
    expect(values(numberCell('a1', '9') + numberCell('[1', '9') + numberCell('B1', '3'))).toEqual([
      null,
      3
    ])
    expect(values(numberCell('Z1', '3'))).toHaveLength(26)
  })

  it('drops a cell that sits outside any row', () => {
    const sheet = sheetWith(numberCell('A1', '1') + row(1, numberCell('A1', '2')))
    expect(sheet.rows).toEqual([[2]])
  })

  it('keeps an empty row in its place', () => {
    const sheet = sheetWith(
      row(1, numberCell('A1', '1')) + '<row r="2"/>' + row(3, numberCell('A3', '3'))
    )
    expect(sheet.rows).toEqual([[1], [], [3]])
  })

  it('lets a later cell overwrite an earlier one at the same reference', () => {
    expect(values(numberCell('A1', '1') + numberCell('A1', '2'))).toEqual([2])
  })
})
