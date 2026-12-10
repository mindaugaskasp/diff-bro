import { formatBodyOf } from './formatBodyOf'
import { type FormatKind, formatKindOf } from './formatKindOf'
import type { CellValue } from './Sheet'

const DAY_MS = 86_400_000
// 1899-12-30, the epoch that makes serial 61 (1900-03-01) land correctly.
const EPOCH_1900 = Date.UTC(1899, 11, 30)
const EPOCH_1904 = Date.UTC(1904, 0, 1)
const LAST_SERIAL = 2_958_465
const PHANTOM_LEAP_DAY = 61

const twoDigits = (part: number): string => String(part).padStart(2, '0')

function isoDate(date: Date): string {
  const month = twoDigits(date.getUTCMonth() + 1)
  return `${String(date.getUTCFullYear())}-${month}-${twoDigits(date.getUTCDate())}`
}

function isoTime(date: Date): string {
  const minutes = twoDigits(date.getUTCMinutes())
  return `${twoDigits(date.getUTCHours())}:${minutes}:${twoDigits(date.getUTCSeconds())}`
}

function temporalText(kind: FormatKind, date: Date): string {
  if (kind === 'date') return isoDate(date)
  return kind === 'time' ? isoTime(date) : `${isoDate(date)} ${isoTime(date)}`
}

function percentText(amount: number, code: string): string {
  const decimals = /\.(0+)/.exec(formatBodyOf(code))?.[1]?.length ?? 0
  return `${(amount * 100).toFixed(decimals)}%`
}

function isFiniteNumber(cell: CellValue): cell is number {
  return typeof cell === 'number' && Number.isFinite(cell)
}

function isSerial(amount: number): boolean {
  return amount >= 0 && amount <= LAST_SERIAL
}

// Number formats, far enough to stop a date reading as 45870: locale-free, not Excel's engine.
export class CellDisplayFormatter {
  public constructor(private readonly isDate1904: boolean) {}

  // Null when the raw value already reads correctly.
  public displayText(cell: CellValue, code: string): string | null {
    if (!isFiniteNumber(cell)) return null
    const kind = formatKindOf(code)
    if (kind === 'percent') return percentText(cell, code)
    if (kind === 'other' || !isSerial(cell)) return null
    return temporalText(kind, this.dateOf(cell))
  }

  private dateOf(serial: number): Date {
    if (this.isDate1904) return new Date(EPOCH_1904 + Math.round(serial * DAY_MS))
    // The 1900 system counts a 29th of February that never happened.
    const days = serial < PHANTOM_LEAP_DAY ? serial + 1 : serial
    return new Date(EPOCH_1900 + Math.round(days * DAY_MS))
  }
}
