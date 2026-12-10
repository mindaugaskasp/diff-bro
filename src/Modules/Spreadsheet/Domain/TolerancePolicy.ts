import type { ComparableCell, TaggedCell } from './TaggedCell'
import type { CellValue } from './Sheet'
import type { Tolerance } from './SheetDiff'

const PERCENT = 100

function partsOf(cell: ComparableCell | undefined): TaggedCell {
  if (cell !== null && typeof cell === 'object') return cell
  return { shown: cell ?? null, behind: '', isExact: false }
}

// A blank and an absent cell are the same thing.
function blankAsText(cell: CellValue): CellValue {
  return cell ?? ''
}

function isFiniteNumber(cell: CellValue): cell is number {
  return typeof cell === 'number' && Number.isFinite(cell)
}

// Decides when two cells count as the same. A tolerance is a statement about
// amounts: it never reaches an exact-only cell, such as the serial behind a date.
export class TolerancePolicy {
  public constructor(private readonly tolerance: Tolerance | null) {}

  // The two values, ignoring what stands behind them.
  public isSameValue(a: ComparableCell | undefined, b: ComparableCell | undefined): boolean {
    const left = partsOf(a)
    const right = partsOf(b)
    if (blankAsText(left.shown) === blankAsText(right.shown)) return true
    return !left.isExact && !right.isExact && this.isWithin(left.shown, right.shown)
  }

  public isSameCell(a: ComparableCell | undefined, b: ComparableCell | undefined): boolean {
    return partsOf(a).behind === partsOf(b).behind && this.isSameValue(a, b)
  }

  public changedColumns(
    left: readonly ComparableCell[],
    right: readonly ComparableCell[]
  ): number[] {
    const columns: number[] = []
    const width = Math.max(left.length, right.length)
    for (let column = 0; column < width; column++) {
      if (!this.isSameCell(left[column], right[column])) columns.push(column)
    }
    return columns
  }

  // A number that crossed zero is material at any threshold.
  private isWithin(a: CellValue, b: CellValue): boolean {
    if (!isFiniteNumber(a) || !isFiniteNumber(b) || a * b < 0) return false
    const delta = Math.abs(a - b)
    return this.isUnderFloor(delta) || this.isUnderShare(delta, Math.max(Math.abs(a), Math.abs(b)))
  }

  private isUnderFloor(delta: number): boolean {
    const floor = this.tolerance?.abs
    return typeof floor === 'number' && delta <= floor
  }

  private isUnderShare(delta: number, scale: number): boolean {
    const share = this.tolerance?.pct
    return typeof share === 'number' && scale > 0 && (delta / scale) * PERCENT <= share
  }
}
