import { type UnzipFileInfo, unzipSync } from 'fflate'
import type { ArchiveEntry } from '../Domain/InflationPolicy'
import { XlsxError } from '../Domain/XlsxError'

// unzipSync inflates an admitted entry whole before anything can check its real
// size; the bound during inflation is the size the header declared.
export function inflateArchive(
  bytes: Uint8Array,
  shouldInflate: (entry: ArchiveEntry) => boolean
): ReadonlyMap<string, Uint8Array> {
  const shouldKeep = (file: UnzipFileInfo): boolean =>
    shouldInflate({ name: file.name, packedSize: file.size, size: file.originalSize })
  try {
    return new Map(Object.entries(unzipSync(bytes, { filter: shouldKeep })))
  } catch {
    throw new XlsxError('unzip', 'not a readable .xlsx archive')
  }
}
