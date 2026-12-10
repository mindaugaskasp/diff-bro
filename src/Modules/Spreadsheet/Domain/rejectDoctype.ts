import { XlsxError } from './XlsxError'

// A DOCTYPE is the way in for XXE and entity bombs; OOXML never carries one.
export function rejectDoctype(xml: string): void {
  if (/<!doctype/i.test(xml)) {
    throw new XlsxError('doctype', 'XML DOCTYPE declarations are not allowed in .xlsx')
  }
}
