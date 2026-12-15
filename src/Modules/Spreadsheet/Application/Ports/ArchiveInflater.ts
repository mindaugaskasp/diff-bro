import type { ArchiveEntry } from '../../Domain/Xlsx/InflationPolicy'

export interface ArchiveInflater {
  // Inflates the entries the caller admits. Throws an XlsxError when the bytes are not an archive.
  inflate(
    bytes: Uint8Array,
    shouldInflate: (entry: ArchiveEntry) => boolean
  ): ReadonlyMap<string, Uint8Array>
}
