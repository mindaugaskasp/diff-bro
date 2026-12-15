import { fileNameOf } from '../../../Shared/Kernel/fileNameOf'
import { fileGroupDescriptor } from './fileGroupDescriptor'
import { filenamesPlist } from './filenamesPlist'
import { fileUrl } from './fileUrl'
import type { Flavour } from './Flavour'
import { gnomeCopiedFiles } from './gnomeCopiedFiles'
import { hdrop } from './hdrop'
import { uriList } from './uriList'

export interface FlavourSpec {
  readonly paths: readonly string[]
  readonly platform: string
  // The staged file's content, which only the Windows layout carries.
  readonly bytes?: Buffer | undefined
}

type Paths = readonly [string, ...string[]]

type Layout = (paths: Paths, bytes: Buffer) => Flavour[]

const DROP_EFFECT_COPY = Buffer.from([1, 0, 0, 0])
const NOTHING = Buffer.alloc(0)

function macFlavours(paths: Paths): Flavour[] {
  return [
    { format: 'NSFilenamesPboardType', buffer: filenamesPlist(paths) },
    { format: 'public.file-url', buffer: Buffer.from(fileUrl(paths[0]), 'utf8') }
  ]
}

// The documented Win32 layout and the support probe, not the write path:
// Electron cannot put these on the clipboard (see windowsFileDropListCommand).
// The copy effect is never a move, so the staged file is left to expire.
function windowsFlavours(paths: Paths, bytes: Buffer): Flavour[] {
  const name = fileNameOf(paths[0])
  return [
    { format: 'FileGroupDescriptorW', buffer: fileGroupDescriptor(name, bytes.length) },
    { format: 'FileContents', buffer: bytes },
    { format: 'Preferred DropEffect', buffer: DROP_EFFECT_COPY },
    // What the reader here knows how to find, so a paste back into the app works.
    { format: 'CF_HDROP', buffer: hdrop(paths) }
  ]
}

function freedesktopFlavours(paths: Paths): Flavour[] {
  return [
    { format: 'text/uri-list', buffer: Buffer.from(uriList(paths), 'utf8') },
    { format: 'x-special/gnome-copied-files', buffer: Buffer.from(gnomeCopiedFiles(paths), 'utf8') }
  ]
}

// Named, never defaulted: answering an unknown platform with the freedesktop
// flavours made every platform claim it could carry a file.
const LAYOUTS: ReadonlyMap<string, Layout> = new Map<string, Layout>([
  ['darwin', macFlavours],
  ['win32', windowsFlavours],
  ['linux', freedesktopFlavours],
  ['freebsd', freedesktopFlavours],
  ['openbsd', freedesktopFlavours],
  ['netbsd', freedesktopFlavours],
  ['sunos', freedesktopFlavours]
])

// Every flavour for a platform, in the order they are written. None for a
// platform with no known file flavour, or for no paths.
export function fileFlavours(spec: FlavourSpec): Flavour[] {
  const [first, ...rest] = spec.paths.filter((path) => path !== '')
  const layout = LAYOUTS.get(spec.platform)
  return layout && first !== undefined ? layout([first, ...rest], spec.bytes ?? NOTHING) : []
}
