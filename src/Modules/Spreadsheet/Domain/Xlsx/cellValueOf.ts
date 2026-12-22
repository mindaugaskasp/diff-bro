import type { PendingCell } from './PendingCell'
import type { CellValue } from '../Sheet/CellValue'

function sharedStringAt(raw: string, sharedStrings: readonly string[]): string {
  return sharedStrings[Number.parseInt(raw, 10)] ?? ''
}

function numberOrText(raw: string): CellValue {
  if (raw === '') return ''
  const amount = Number(raw)
  return Number.isFinite(amount) ? amount : raw
}

export function cellValueOf(cell: PendingCell, sharedStrings: readonly string[]): CellValue {
  switch (cell.type) {
    case 's': {
      return sharedStringAt(cell.raw, sharedStrings)
    }
    case 'inlineStr': {
      return cell.inlineText
    }
    case 'b': {
      return cell.raw === '1'
    }
    case 'str':
    case 'e': {
      return cell.raw
    }
    default: {
      return numberOrText(cell.raw)
    }
  }
}
