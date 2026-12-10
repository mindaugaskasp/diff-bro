import type { ReaderLimits } from './readerDefaults'
import { XlsxError } from './XlsxError'

export interface ArchiveEntry {
  readonly name: string
  readonly packedSize: number
  // What the archive's own header claims the entry inflates to.
  readonly size: number
}

const TOO_MUCH = 'the archive inflates to too much data'

// Refuses a decompression bomb twice: on the sizes the archive declares, before
// anything is inflated, and on the sizes that actually came out.
export class InflationPolicy {
  private declaredTotal = 0
  private refusal: string | null = null

  public constructor(private readonly limits: ReaderLimits) {}

  public checkInput(byteLength: number): void {
    if (byteLength > this.limits.maxInputBytes) {
      throw new XlsxError('bomb', 'file exceeds the maximum .xlsx size')
    }
  }

  // After a refusal nothing more is weighed.
  public weigh(entry: ArchiveEntry): void {
    if (this.refusal !== null) return
    this.refusal = this.refusalOf(entry)
    if (this.refusal !== null) return
    this.declaredTotal += entry.size
    if (this.declaredTotal > this.limits.maxTotalBytes) this.refusal = TOO_MUCH
  }

  public hasRefused(): boolean {
    return this.refusal !== null
  }

  public checkDeclared(): void {
    if (this.refusal !== null) throw new XlsxError('bomb', this.refusal)
  }

  public checkInflated(sizes: readonly number[]): void {
    let total = 0
    for (const size of sizes) {
      if (size > this.limits.maxEntryBytes) {
        throw new XlsxError('bomb', 'an inflated entry is too large')
      }
      total += size
      if (total > this.limits.maxTotalBytes) throw new XlsxError('bomb', TOO_MUCH)
    }
  }

  private refusalOf(entry: ArchiveEntry): string | null {
    if (entry.size > this.limits.maxEntryBytes) return 'an entry is too large to inflate'
    const isOverRatio = entry.packedSize > 0 && entry.size / entry.packedSize > this.limits.maxRatio
    return isOverRatio ? 'an entry has a suspicious compression ratio' : null
  }
}
