import { fileUrlToPath } from './fileUrlToPath'
import { pathsFromBinaryPlist } from './pathsFromBinaryPlist'
import { pathsFromHdrop } from './pathsFromHdrop'
import { pathsFromPlist } from './pathsFromPlist'
import { pathsFromUriList } from './pathsFromUriList'
import { plistStrings } from './plistStrings'

// A clipboard read one flavour at a time. Either read may throw for a flavour
// the platform does not have.
export interface FlavourSource {
  readonly textOf: (format: string) => string
  readonly bytesOf: (format: string) => Buffer
}

type PathSource = (source: FlavourSource) => string[]

const NOTHING = Buffer.alloc(0)
const FILENAMES = 'NSFilenamesPboardType'

const SOURCES: readonly PathSource[] = [
  ({ bytesOf }): string[] => pathsFromUriList(bytesOf('text/uri-list').toString('utf8')),
  ({ textOf }): string[] => pathsFromUriList(textOf('text/uri-list')),
  ({ bytesOf }): string[] => pathsFromBinaryPlist(bytesOf(FILENAMES)),
  ({ bytesOf }): string[] => pathsFromPlist(bytesOf(FILENAMES).toString('utf8')),
  // An XML plist of file URLs, and only ever the first copied file.
  ({ bytesOf }): string[] =>
    plistStrings(bytesOf('Apple URL pasteboard type').toString('utf8')).flatMap(
      (uri) => fileUrlToPath(uri) ?? []
    ),
  ({ textOf }): string[] =>
    [fileUrlToPath(textOf('public.file-url'))].flatMap((path) => path ?? []),
  ({ bytesOf }): string[] => pathsFromHdrop(bytesOf('CF_HDROP')),
  ({ bytesOf }): string[] =>
    [bytesOf('FileNameW').toString('utf16le').replace(/\0+$/, '').trim()].filter(
      (path) => path !== ''
    )
]

function guardedSource(source: FlavourSource): FlavourSource {
  return {
    textOf: (format): string => {
      try {
        return source.textOf(format)
      } catch {
        return ''
      }
    },
    bytesOf: (format): Buffer => {
      try {
        return source.bytesOf(format)
      } catch {
        return NOTHING
      }
    }
  }
}

// Absolute paths from the clipboard's file flavours; empty when it holds no
// files. Read by content, never by the list of formats: macOS omits the
// filenames type from that list while serving it, and lists text/uri-list while
// serving nothing for it. The paths are untrusted, and the caller gates each one
// before anything is read (hard rule 6).
export function clipboardFilePaths(source: FlavourSource): string[] {
  const flavours = guardedSource(source)
  for (const read of SOURCES) {
    const paths = read(flavours)
    if (paths.length > 0) return paths
  }
  return []
}
