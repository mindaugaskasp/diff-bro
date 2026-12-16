import { describe, expect, it } from 'vitest'
import { builtinFormatCode } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/builtinFormatCode'

describe('builtinFormatCode', () => {
  it.each([
    [9, '0%'],
    [10, '0.00%'],
    [14, 'mm-dd-yy'],
    [15, 'd-mmm-yy'],
    [16, 'd-mmm'],
    [17, 'mmm-yy'],
    [18, 'h:mm AM/PM'],
    [19, 'h:mm:ss AM/PM'],
    [20, 'h:mm'],
    [21, 'h:mm:ss'],
    [22, 'm/d/yy h:mm'],
    [45, 'mm:ss'],
    [46, '[h]:mm:ss'],
    [47, 'mmss.0']
  ])('reads built-in id %i as %s', (id, code) => {
    expect(builtinFormatCode(id)).toBe(code)
  })

  it.each([[0], [8], [164]])('knows no code for id %i, which styles.xml must name', (id) => {
    expect(builtinFormatCode(id)).toBe('')
  })
})
