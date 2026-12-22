import type { Run } from './AlignmentPart'
import type { Region } from './Region'

// Collects decisions about single lines of a region into the fewest runs
// that say them. Rows and columns are counted from the region's start.
export class RunBuilder {
  private readonly runs: Run[] = []
  private same = { row: 0, column: 0, count: 0 }
  private differing = { row: 0, column: 0, removed: 0, inserted: 0 }

  public constructor(private readonly region: Region) {}

  public keep(row: number, column: number): void {
    this.flushDiffering()
    if (this.same.count === 0) this.same = { row, column, count: 0 }
    this.same.count += 1
  }

  public remove(row: number, column: number): void {
    this.openDiffering(row, column)
    this.differing.removed += 1
  }

  public insert(row: number, column: number): void {
    this.openDiffering(row, column)
    this.differing.inserted += 1
  }

  // Whatever is left of either side once the other has run out.
  public finish(row: number, column: number): Run[] {
    const { leftStart, leftEnd, rightStart, rightEnd } = this.region
    const [removed, inserted] = [leftEnd - leftStart - row, rightEnd - rightStart - column]
    if (removed > 0 || inserted > 0) {
      this.openDiffering(row, column)
      this.differing.removed += removed
      this.differing.inserted += inserted
    }
    this.flushSame()
    this.flushDiffering()
    return this.runs
  }

  private openDiffering(row: number, column: number): void {
    this.flushSame()
    const isOpen = this.differing.removed > 0 || this.differing.inserted > 0
    if (!isOpen) this.differing = { row, column, removed: 0, inserted: 0 }
  }

  private flushSame(): void {
    const { row, column, count } = this.same
    const { leftStart, rightStart } = this.region
    if (count > 0) {
      this.runs.push({
        kind: 'same',
        leftStart: leftStart + row,
        rightStart: rightStart + column,
        count
      })
    }
    this.same = { row: 0, column: 0, count: 0 }
  }

  private flushDiffering(): void {
    const { row, column, removed, inserted } = this.differing
    const { leftStart, rightStart } = this.region
    if (removed > 0 || inserted > 0) {
      this.runs.push({
        kind: 'diff',
        leftStart: leftStart + row,
        leftCount: removed,
        rightStart: rightStart + column,
        rightCount: inserted
      })
    }
    this.differing = { row: 0, column: 0, removed: 0, inserted: 0 }
  }
}
