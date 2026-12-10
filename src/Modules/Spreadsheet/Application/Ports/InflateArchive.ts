import type { ArchiveEntry } from '../../Domain/InflationPolicy'

// Throws an XlsxError when the bytes are not a readable archive.
export type InflateArchive = (
  bytes: Uint8Array,
  shouldInflate: (entry: ArchiveEntry) => boolean
) => ReadonlyMap<string, Uint8Array>
