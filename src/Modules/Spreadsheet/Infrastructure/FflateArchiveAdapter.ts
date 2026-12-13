import { type UnzipFileInfo, unzipSync } from 'fflate'
import type { ArchiveInflater } from '../Application/Ports/ArchiveInflater'
import type { ArchiveEntry } from '../Domain/Xlsx/InflationPolicy'
import { XlsxError } from '../Domain/Xlsx/XlsxError'

// unzipSync inflates an admitted entry whole; the bound while it does is the size its header declared.
export class FflateArchiveAdapter implements ArchiveInflater {
  public inflate(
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
}
