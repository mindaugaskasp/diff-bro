import type { Digest } from './Digest'
import { MAX_LINE_BYTES } from './maxLineBytes'

const FIRST_CAPACITY = 1024

interface Columns {
  readonly offsets: Float64Array
  readonly lengths: Uint32Array
  readonly high: Uint32Array
  readonly low: Uint32Array
}

function grown(columns: Columns, capacity: number): Columns {
  const offsets = new Float64Array(capacity)
  const [lengths, high, low] = [0, 1, 2].map(() => new Uint32Array(capacity))
  if (!lengths || !high || !low) return columns
  offsets.set(columns.offsets)
  lengths.set(columns.lengths)
  high.set(columns.high)
  low.set(columns.low)
  return { offsets, lengths, high, low }
}

// Collects one record a line into four typed columns that double as they
// fill, so an index of millions of lines is a few flat blocks.
export class LineIndexBuilder {
  private columns = grown(
    {
      offsets: new Float64Array(0),
      lengths: new Uint32Array(0),
      high: new Uint32Array(0),
      low: new Uint32Array(0)
    },
    FIRST_CAPACITY
  )

  private count = 0

  public add(offset: number, length: number, digest: Digest): void {
    if (this.count === this.columns.offsets.length) {
      this.columns = grown(this.columns, this.count * 2)
    }
    const { offsets, lengths, high, low } = this.columns
    offsets[this.count] = offset
    lengths[this.count] = Math.min(length, MAX_LINE_BYTES)
    high[this.count] = digest.high
    low[this.count] = digest.low
    this.count += 1
  }

  public build(): Columns & { readonly count: number } {
    const { offsets, lengths, high, low } = this.columns
    return {
      count: this.count,
      offsets: offsets.subarray(0, this.count),
      lengths: lengths.subarray(0, this.count),
      high: high.subarray(0, this.count),
      low: low.subarray(0, this.count)
    }
  }
}
