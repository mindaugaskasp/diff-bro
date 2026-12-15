import { describe, expect, it } from 'vitest'
import { CellDisplayFormatter } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/CellDisplayFormatter'

const from1900 = new CellDisplayFormatter(false)
const from1904 = new CellDisplayFormatter(true)

describe('CellDisplayFormatter', () => {
  it.each([
    [1, '1900-01-01'],
    [59, '1900-02-28'],
    [60, '1900-03-01'],
    [61, '1900-03-01'],
    [25_569, '1970-01-01'],
    [45_870, '2025-08-01'],
    [0, '1899-12-31'],
    [2_958_465, '9999-12-31']
  ])('reads the 1900 serial %d as %s', (serial, date) => {
    expect(from1900.displayText(serial, 'yyyy-mm-dd')).toBe(date)
  })

  it('counts from 1904 when told to, with no phantom leap day', () => {
    expect(from1904.displayText(0, 'yyyy-mm-dd')).toBe('1904-01-01')
    expect(from1904.displayText(59, 'yyyy-mm-dd')).toBe('1904-02-29')
    expect(from1904.displayText(24_107, 'yyyy-mm-dd')).toBe('1970-01-01')
  })

  it('shows a time, and both for a datetime', () => {
    expect(from1900.displayText(0.5, 'h:mm:ss')).toBe('12:00:00')
    expect(from1900.displayText(0.750_011_574, 'h:mm:ss')).toBe('18:00:01')
    expect(from1900.displayText(45_870.75, 'm/d/yy h:mm')).toBe('2025-08-01 18:00:00')
  })

  it('shows a percentage to the decimals of the first section', () => {
    expect(from1900.displayText(0.125, '0%')).toBe('13%')
    expect(from1900.displayText(0.125, '0.00%')).toBe('12.50%')
    expect(from1900.displayText(-0.5, '0.0%;0.000%')).toBe('-50.0%')
    expect(from1900.displayText(2_958_470, '0%')).toBe('295847000%')
  })

  it('declines what it has no better text for', () => {
    expect(from1900.displayText(1234.5, '#,##0.00')).toBeNull()
    expect(from1900.displayText('text', 'yyyy-mm-dd')).toBeNull()
    expect(from1900.displayText(true, 'yyyy-mm-dd')).toBeNull()
    expect(from1900.displayText(null, '0%')).toBeNull()
    expect(from1900.displayText(Number.NaN, 'yyyy-mm-dd')).toBeNull()
    expect(from1900.displayText(Number.POSITIVE_INFINITY, '0%')).toBeNull()
    expect(from1900.displayText(-1, 'yyyy-mm-dd')).toBeNull()
    expect(from1900.displayText(2_958_466, 'yyyy-mm-dd')).toBeNull()
  })
})
