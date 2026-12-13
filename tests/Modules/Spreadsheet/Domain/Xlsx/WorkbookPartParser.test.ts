import { describe, expect, it } from 'vitest'
import { WorkbookPartParser } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/WorkbookPartParser'
import { send } from './xmlEvents'

describe('WorkbookPartParser', () => {
  it('lists the sheets in order, with their relation and hidden state', () => {
    const parser = new WorkbookPartParser()
    send(parser, 'sheet', { name: 'P&amp;L', 'r:id': 'rId1' })
    send(parser, 'sheet', { name: 'Gone', 'r:Id': 'rId2', state: 'hidden' })
    send(parser, 'sheet', { state: 'veryHidden' })
    send(parser, 'sheet', { name: 'Shown', 'r:id': 'rId4', state: 'visible' })
    expect(parser.sheets()).toEqual([
      { name: 'P&L', relationId: 'rId1', isHidden: false },
      { name: 'Gone', relationId: 'rId2', isHidden: true },
      { name: '', relationId: '', isHidden: true },
      { name: 'Shown', relationId: 'rId4', isHidden: false }
    ])
  })

  it.each([
    ['1', true],
    ['true', true],
    ['0', false],
    ['yes', false]
  ])('reads date1904="%s"', (written, isFrom1904) => {
    const parser = new WorkbookPartParser()
    expect(parser.isDate1904()).toBe(false)
    send(parser, 'workbookPr', { date1904: written })
    expect(parser.isDate1904()).toBe(isFrom1904)
  })

  it('counts from 1900 when the property is absent', () => {
    const parser = new WorkbookPartParser()
    send(parser, 'workbookPr')
    expect(parser.isDate1904()).toBe(false)
  })
})
