import { describe, expect, it } from 'vitest'
import { StylesParser } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/StylesParser'
import { close, open, send } from './xmlEvents'

function withCellFormats(parser: StylesParser, ids: readonly (string | undefined)[]): StylesParser {
  open(parser, 'cellXfs')
  for (const id of ids) send(parser, 'xf', id === undefined ? {} : { numFmtId: id })
  close(parser, 'cellXfs')
  return parser
}

describe('StylesParser', () => {
  it('answers one format code per cell format, built-in or custom', () => {
    const parser = new StylesParser()
    open(parser, 'numFmts')
    send(parser, 'numFmt', { numFmtId: '164', formatCode: 'yyyy&quot;x&quot;' })
    close(parser, 'numFmts')
    expect(withCellFormats(parser, ['0', '14', '164', '999']).formatCodes()).toEqual([
      '',
      'mm-dd-yy',
      'yyyy&quot;x&quot;',
      ''
    ])
  })

  it('reads a cell format with no usable id as General', () => {
    expect(withCellFormats(new StylesParser(), [undefined, 'x', '9']).formatCodes()).toEqual([
      '',
      '',
      '0%'
    ])
  })

  it('reads a custom format only inside numFmts, and a cell format only inside cellXfs', () => {
    const parser = new StylesParser()
    send(parser, 'numFmt', { numFmtId: '9', formatCode: 'outside' })
    send(parser, 'xf', { numFmtId: '10' })
    open(parser, 'numFmts')
    send(parser, 'numFmt', { numFmtId: 'x', formatCode: 'unusable' })
    send(parser, 'numFmt', { numFmtId: '10' })
    close(parser, 'numFmts')
    withCellFormats(parser, ['9', '10'])
    send(parser, 'xf', { numFmtId: '9' })
    send(parser, 'numFmt', { numFmtId: '9', formatCode: 'late' })
    expect(parser.formatCodes()).toEqual(['0%', ''])
  })

  it('does not count what a cell format contains', () => {
    const parser = new StylesParser()
    open(parser, 'cellXfs')
    open(parser, 'xf', { numFmtId: '9' })
    send(parser, 'alignment')
    close(parser, 'xf')
    send(parser, 'xf', { numFmtId: '10' })
    close(parser, 'cellXfs')
    expect(parser.formatCodes()).toEqual(['0%', '0.00%'])
  })

  it('stops counting cell formats at 65,536', () => {
    const ids = Array.from({ length: 65_540 }, () => '9')
    expect(withCellFormats(new StylesParser(), ids).formatCodes()).toHaveLength(65_536)
  })
})
