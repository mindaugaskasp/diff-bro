import { describe, expect, it } from 'vitest'
import { comparableCell } from '../../../../../src/Modules/Spreadsheet/Domain/Tolerance/comparableCell'
import type { ComparableCell } from '../../../../../src/Modules/Spreadsheet/Domain/Tolerance/TaggedCell'
import { TolerancePolicy } from '../../../../../src/Modules/Spreadsheet/Domain/Tolerance/TolerancePolicy'

const exact = new TolerancePolicy(null)
const taggedCell = (shown: number, behind: string, isExact = false): ComparableCell => ({
  shown,
  behind,
  isExact
})

describe('TolerancePolicy', () => {
  it('with no tolerance, holds two cells to the same value', () => {
    expect(exact.isSameCell(1, 1)).toBe(true)
    expect(exact.isSameCell(1, 1.0001)).toBe(false)
    expect(exact.isSameCell(1, '1')).toBe(false)
    expect(new TolerancePolicy({}).isSameCell(1, 1.0001)).toBe(false)
  })

  it('reads a blank, a null and an absent cell as one thing', () => {
    expect(exact.isSameCell(null, '')).toBe(true)
    expect(exact.isSameCell(undefined, '')).toBe(true)
    expect(exact.isSameCell(undefined, null)).toBe(true)
    expect(exact.isSameCell(0, '')).toBe(false)
  })

  it('forgives a difference at or under the absolute floor', () => {
    const policy = new TolerancePolicy({ abs: 0.01 })
    expect(policy.isSameCell(500, 500.01)).toBe(true)
    expect(policy.isSameCell(500, 500.02)).toBe(false)
    expect(new TolerancePolicy({ abs: 0 }).isSameCell(2, 3)).toBe(false)
  })

  it('forgives a difference at or under the relative threshold', () => {
    const policy = new TolerancePolicy({ pct: 1 })
    expect(policy.isSameCell(1000, 1005)).toBe(true)
    expect(policy.isSameCell(100, 99)).toBe(true)
    expect(policy.isSameCell(1000, 1050)).toBe(false)
    expect(policy.isSameCell(0, 0.005)).toBe(false)
  })

  it('never forgives a sign change, or anything that is not two finite numbers', () => {
    const policy = new TolerancePolicy({ abs: 100, pct: 1000 })
    expect(policy.isSameCell(5, -5)).toBe(false)
    expect(policy.isSameCell('500', 500)).toBe(false)
    expect(policy.isSameCell(true, 1)).toBe(false)
    expect(policy.isSameCell(Number.NaN, Number.NaN)).toBe(false)
    expect(policy.isSameCell(0, -0.005)).toBe(true)
  })

  it('compares the value and what stands behind it apart', () => {
    const policy = new TolerancePolicy({ abs: 0.01 })
    expect(policy.isSameCell(taggedCell(500.004, '=SUM'), taggedCell(500, '=SUM'))).toBe(true)
    expect(policy.isSameCell(taggedCell(500.004, '=SUM'), 500)).toBe(false)
    expect(policy.isSameValue(taggedCell(500.004, '=SUM'), 500)).toBe(true)
    expect(exact.isSameCell(taggedCell(3, '=A'), taggedCell(3, '=B'))).toBe(false)
  })

  it('never lets a tolerance reach an exact-only cell', () => {
    const policy = new TolerancePolicy({ pct: 1 })
    expect(policy.isSameCell(taggedCell(45_870, '', true), taggedCell(46_100, '', true))).toBe(
      false
    )
    expect(policy.isSameCell(taggedCell(45_870, '', true), 46_100)).toBe(false)
    expect(policy.isSameCell(46_100, taggedCell(45_870, '', true))).toBe(false)
    expect(policy.isSameCell(taggedCell(45_870, '', true), taggedCell(45_870, '', true))).toBe(true)
  })

  it('lists the columns where two rows differ, past the end of the shorter', () => {
    expect(exact.changedColumns(['a', 1], ['a', 1, null, ''])).toEqual([])
    expect(exact.changedColumns(['a', 1, 5], ['a', 2])).toEqual([1, 2])
    expect(exact.changedColumns([], [])).toEqual([])
  })
})

describe('comparableCell', () => {
  it('answers the raw value where the cell has nothing more', () => {
    expect(comparableCell(3, null)).toBe(3)
    expect(comparableCell(undefined, undefined)).toBeNull()
    expect(comparableCell(0.125, { display: '12.50%' })).toBe(0.125)
  })

  it('tags a formula by its R1C1 form, an error over it, and a date as exact-only', () => {
    expect(comparableCell(3, { formula: 'A1+B1', normalForm: 'RC[-2]+RC[-1]' })).toEqual({
      shown: 3,
      behind: '=RC[-2]+RC[-1]',
      isExact: false
    })
    expect(comparableCell(3, { formula: 'A1' })).toMatchObject({ behind: '=A1' })
    expect(comparableCell('#N/A', { formula: 'A1', isError: true })).toMatchObject({ behind: '#' })
    expect(comparableCell(45_870, { display: '2025-08-01', isTemporal: true })).toEqual({
      shown: 45_870,
      behind: '',
      isExact: true
    })
  })
})
