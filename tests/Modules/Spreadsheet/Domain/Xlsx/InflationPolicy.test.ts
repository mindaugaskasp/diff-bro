import { describe, expect, it } from 'vitest'
import { InflationPolicy } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/InflationPolicy'
import { isWorkbookPart } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/isWorkbookPart'
import { READER_DEFAULTS } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/readerDefaults'
import { XlsxError } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import type { ReaderLimits } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/ReaderLimits'

const policyWith = (limits: Partial<ReaderLimits>): InflationPolicy =>
  new InflationPolicy({ ...READER_DEFAULTS, ...limits })

const entry = (
  size: number,
  packedSize = size
): { name: string; size: number; packedSize: number } => ({
  name: 'xl/workbook.xml',
  size,
  packedSize
})

function refusalOf(act: () => void): string {
  try {
    act()
  } catch (fault) {
    if (fault instanceof XlsxError && fault.code === 'bomb') return fault.message
    throw fault
  }
  return ''
}

describe('InflationPolicy', () => {
  it('refuses a file over the input ceiling, and not one at it', () => {
    const policy = policyWith({ maxInputBytes: 10 })
    expect(
      refusalOf(() => {
        policy.checkInput(10)
      })
    ).toBe('')
    expect(
      refusalOf(() => {
        policy.checkInput(11)
      })
    ).toBe('file exceeds the maximum .xlsx size')
  })

  it('refuses an entry that declares more than the per-entry ceiling', () => {
    const policy = policyWith({ maxEntryBytes: 100 })
    policy.weigh(entry(100))
    expect(policy.hasRefused()).toBe(false)
    policy.weigh(entry(101))
    expect(policy.hasRefused()).toBe(true)
    expect(
      refusalOf(() => {
        policy.checkDeclared()
      })
    ).toBe('an entry is too large to inflate')
  })

  it('refuses an entry over the ratio ceiling, and not one at it', () => {
    const atCeiling = policyWith({ maxRatio: 10 })
    atCeiling.weigh(entry(100, 10))
    atCeiling.weigh(entry(100, 0))
    expect(
      refusalOf(() => {
        atCeiling.checkDeclared()
      })
    ).toBe('')
    const over = policyWith({ maxRatio: 10 })
    over.weigh(entry(101, 10))
    expect(
      refusalOf(() => {
        over.checkDeclared()
      })
    ).toBe('an entry has a suspicious compression ratio')
  })

  it('refuses once the declared sizes add up past the total ceiling', () => {
    const policy = policyWith({ maxTotalBytes: 100 })
    policy.weigh(entry(60))
    policy.weigh(entry(40))
    expect(policy.hasRefused()).toBe(false)
    policy.weigh(entry(1))
    expect(
      refusalOf(() => {
        policy.checkDeclared()
      })
    ).toBe('the archive inflates to too much data')
  })

  it('keeps its first refusal, and weighs nothing after it', () => {
    const policy = policyWith({ maxEntryBytes: 100, maxRatio: 2 })
    policy.weigh(entry(101))
    policy.weigh(entry(50, 1))
    expect(
      refusalOf(() => {
        policy.checkDeclared()
      })
    ).toBe('an entry is too large to inflate')
  })

  it('checks what actually came out, whatever the headers claimed', () => {
    const policy = policyWith({ maxEntryBytes: 100, maxTotalBytes: 150 })
    expect(
      refusalOf(() => {
        policy.checkInflated([100, 50])
      })
    ).toBe('')
    expect(
      refusalOf(() => {
        policy.checkInflated([101])
      })
    ).toBe('an inflated entry is too large')
    expect(
      refusalOf(() => {
        policy.checkInflated([100, 51])
      })
    ).toBe('the archive inflates to too much data')
  })
})

describe('isWorkbookPart', () => {
  it('admits exactly the parts a value diff reads', () => {
    const admitted = [
      'xl/workbook.xml',
      'xl/worksheets/sheet12.xml',
      'xl/sharedStrings.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml'
    ]
    const refused = [
      'xl/vbaProject.bin',
      'xl/theme/theme1.xml',
      'xl/worksheets/_rels/sheet1.xml.rels',
      'xl/worksheets/sheetX.xml',
      'backup/xl/workbook.xml',
      'xl/workbook.xml.bak'
    ]
    expect(admitted.map(isWorkbookPart)).toEqual(admitted.map(() => true))
    expect(refused.map(isWorkbookPart)).toEqual(refused.map(() => false))
  })
})
