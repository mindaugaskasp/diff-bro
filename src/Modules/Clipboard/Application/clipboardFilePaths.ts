import { fileUrlToPath } from './fileUrlToPath'
import { pathsFromBinaryPlist } from './pathsFromBinaryPlist'
import { pathsFromHdrop } from './pathsFromHdrop'
import { pathsFromPlist } from './pathsFromPlist'
import { pathsFromUriList } from './pathsFromUriList'
import { plistStrings } from './plistStrings'

// A clipboard read one flavour at a time. A read may reject for a flavour the
// platform does not have.
export interface FlavourSource {
  readonly bytesOf: (format: string) => Promise<Buffer>
}

type Read = (format: string) => Promise<Buffer>
type PathSource = (bytesOf: Read) => Promise<string[]>

const NOTHING = Buffer.alloc(0)
const FILENAMES = 'NSFilenamesPboardType'

const SOURCES: readonly PathSource[] = [
  async (bytesOf): Promise<string[]> =>
    pathsFromUriList((await bytesOf('text/uri-list')).toString('utf8')),
  async (bytesOf): Promise<string[]> => pathsFromBinaryPlist(await bytesOf(FILENAMES)),
  async (bytesOf): Promise<string[]> => pathsFromPlist((await bytesOf(FILENAMES)).toString('utf8')),
  // An XML plist of file URLs, and only ever the first copied file.
  async (bytesOf): Promise<string[]> =>
    plistStrings((await bytesOf('Apple URL pasteboard type')).toString('utf8')).flatMap(
      (uri) => fileUrlToPath(uri) ?? []
    ),
  async (bytesOf): Promise<string[]> =>
    [fileUrlToPath((await bytesOf('public.file-url')).toString('utf8'))].flatMap(
      (path) => path ?? []
    ),
  async (bytesOf): Promise<string[]> => pathsFromHdrop(await bytesOf('CF_HDROP')),
  async (bytesOf): Promise<string[]> =>
    [(await bytesOf('FileNameW')).toString('utf16le').replace(/\0+$/, '').trim()].filter(
      (path) => path !== ''
    )
]

const guardedRead =
  (source: FlavourSource): Read =>
  async (format) => {
    try {
      return await source.bytesOf(format)
    } catch {
      return NOTHING
    }
  }

// By content, not the format list, which macOS misreports. Untrusted: the caller gates each.
export async function clipboardFilePaths(source: FlavourSource): Promise<string[]> {
  const bytesOf = guardedRead(source)
  for (const read of SOURCES) {
    const paths = await read(bytesOf)
    if (paths.length > 0) return paths
  }
  return []
}
