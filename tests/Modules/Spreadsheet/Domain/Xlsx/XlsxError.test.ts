import { describe, expect, it } from 'vitest'
import { XlsxError } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('XlsxError', () => {
  it('carries its code and message, and names itself', () => {
    const fault = new XlsxError('bomb', 'too much')
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault).toMatchObject({ code: 'bomb', message: 'too much', name: 'XlsxError' })
  })
})
