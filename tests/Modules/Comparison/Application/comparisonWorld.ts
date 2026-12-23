import type {
  ExportTarget,
  FileDesk
} from '../../../../src/Modules/Comparison/Application/Ports/FileDesk'
import type { FileStore } from '../../../../src/Modules/Comparison/Application/Ports/FileStore'
import type { PathRules } from '../../../../src/Modules/Comparison/Application/Ports/PathRules'
import type { Readers } from '../../../../src/Modules/Comparison/Application/Ports/Readers'
import type { LineIndex } from '../../../../src/Modules/Comparison/Domain/LineIndex/LineIndex'

// A disk, a person and a set of readers small enough to state in a case.
export interface World {
  readonly disk: Map<string, Uint8Array>
  readonly folders: Set<string>
  readonly stamps: Map<string, string>
  pickedPath: string | null
  pickedPaths: string[]
  savePath: string | null
  isLargeLoadConfirmed: boolean
  clipboardPaths: string[]
  // Whether the asking window's last key press was the person's own paste.
  isPasteGesture: boolean
  sizeLimitsMb: Record<string, unknown>
  target: ExportTarget | null
  readonly asked: unknown[][]
  // Each window told its file is being read.
  readonly announced: unknown[]
  readonly indexed: string[]
  readonly lineReads: [string, number, number][]
  isLineReadBroken: boolean
}

export const TARGET: ExportTarget = {
  titleKey: 'export.html',
  defaultPath: 'diff.html',
  filters: [{ name: 'HTML', extensions: ['html'] }]
}

export const newWorld = (): World => ({
  disk: new Map(),
  folders: new Set(),
  stamps: new Map(),
  pickedPath: null,
  pickedPaths: [],
  savePath: null,
  isLargeLoadConfirmed: true,
  clipboardPaths: [],
  isPasteGesture: true,
  sizeLimitsMb: {},
  target: TARGET,
  asked: [],
  announced: [],
  indexed: [],
  lineReads: [],
  isLineReadBroken: false
})

// Paths are plain here: lower case is the one spelling, and /profile is the
// profile folder.
export const paths: PathRules = {
  canonical: (path) => path.toLowerCase(),
  isInProfile: (path) => path.toLowerCase().startsWith('/profile'),
  nameOf: (path) => path.slice(path.lastIndexOf('/') + 1)
}

function bytesOf(world: World, path: string): Uint8Array {
  const bytes = world.disk.get(path)
  if (!bytes) throw new Error(`ENOENT: ${path}`)
  return bytes
}

export const filesOver = (world: World): FileStore => ({
  sizeOf: (path) => Promise.resolve().then(() => bytesOf(world, path).length),
  isFile: (path) => Promise.resolve(world.disk.has(path)),
  bytesAt: (path) => Promise.resolve().then(() => bytesOf(world, path)),
  keepText: (path, text): Promise<void> => {
    world.disk.set(path, Buffer.from(text))
    return Promise.resolve()
  }
})

export const deskOver = (world: World): FileDesk => ({
  pickFile: (side, caller): Promise<string | null> => {
    world.asked.push(['pick', side, caller])
    return Promise.resolve(world.pickedPath)
  },
  pickFiles: (caller): Promise<string[]> => {
    world.asked.push(['pick-files', caller])
    return Promise.resolve(world.pickedPaths)
  },
  saveFile: (target, caller): Promise<string | null> => {
    world.asked.push(['save', target, caller])
    return Promise.resolve(world.savePath)
  },
  isLargeLoadConfirmed: (large, caller): Promise<boolean> => {
    world.asked.push(['large', large, caller])
    return Promise.resolve(world.isLargeLoadConfirmed)
  },
  announceReading: (caller): void => {
    world.announced.push(caller)
  },
  clipboardPaths: () => Promise.resolve(world.clipboardPaths),
  isPasteGesture: (caller): boolean => {
    world.asked.push(['paste gesture', caller])
    return world.isPasteGesture
  },
  sizeLimitMb: (fileType) => world.sizeLimitsMb[fileType],
  exportTarget: (format, name): ExportTarget | null => {
    world.asked.push(['target', format, name])
    return world.target
  }
})

function indexOf(world: World, path: string): LineIndex {
  const lines = Buffer.from(bytesOf(world, path)).toString().split('\n')
  return {
    path,
    count: lines.length,
    offsets: new Float64Array(lines.length),
    lengths: Uint32Array.from(lines, (line) => line.length),
    high: Uint32Array.from(lines, (line) => line.length),
    low: Uint32Array.from(lines, (line) => line.codePointAt(0) ?? 0),
    bytesScanned: 0,
    isTruncated: lines.includes('…')
  }
}

export const readersOver = (world: World): Readers => ({
  decodeText: (bytes) => ({ content: Buffer.from(bytes).toString(), encoding: 'TEST-8' }),
  workbookSheets: (bytes, maxInputBytes): unknown[] => {
    if (bytes.length < 8) throw new Error('not a workbook')
    return [{ name: 'Sheet', maxInputBytes }]
  },
  indexFile: (path): Promise<LineIndex> => {
    world.indexed.push(path)
    return Promise.resolve().then(() => indexOf(world, path))
  },
  indexedLines: (index, from, until): Promise<string[]> => {
    world.lineReads.push([index.path, from, until])
    if (world.isLineReadBroken) return Promise.reject(new Error('gone'))
    return Promise.resolve(
      Buffer.from(bytesOf(world, index.path)).toString().split('\n').slice(from, until)
    )
  },
  diffDigests: (left, right) => ({
    runs: Int32Array.from([0, 0, left.count, 0, right.count]),
    additions: right.count,
    deletions: left.count,
    isApproximate: false
  }),
  stampOf: (path) =>
    Promise.resolve().then(
      () => world.stamps.get(path) ?? `${bytesOf(world, path).length.toString()} 0`
    )
})
