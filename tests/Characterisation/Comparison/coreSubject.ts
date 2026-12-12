// The one file that knows where the comparison's main-side cores live: the
// line scanner and its digests, the alignment of two digest sequences, the
// index of a file on disk, the policy for a window of lines, decoding a
// file's bytes, batching files opened together, and checksums. The suites
// beside it are frozen through the conversion; only these bindings move.
import * as decoding from '../../../src/main/decodeText.js'
import * as aligning from '../../../src/main/hashDiff.js'
import * as hashing from '../../../src/main/hashing.js'
import * as indexing from '../../../src/main/lineIndex.js'
import * as scanning from '../../../src/main/lineIndexCore.js'
import * as batching from '../../../src/main/openFileBatch.js'
import * as windows from '../../../src/main/streamWindow.js'

type Loose = (...given: readonly unknown[]) => unknown

// Told as whatever the binding beside it says: the legacy code is untyped.
const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── a line's digest, and the scanner that finds lines ────────────────────────

export interface Digest {
  readonly high: number
  readonly low: number
}

export interface LineRecord extends Digest {
  // Where the line's content starts, and how many bytes it has, without its
  // terminator.
  readonly offset: number
  readonly length: number
}

export function digestOf(text: string): Digest {
  const lanes: { hi: number; lo: number } = run(scanning.digestBytes, Buffer.from(text))
  return { high: lanes.hi, low: lanes.lo }
}

export interface Scan {
  readonly lines: LineRecord[]
  // The text each record points at, read back out of the bytes scanned.
  readonly texts: string[]
  readonly isFull: boolean
  readonly count: number
  readonly bytesSeen: number
}

interface LegacyScanner {
  push(chunk: Uint8Array): void
  end(): void
  ['full'](): boolean
  count(): number
  bytesSeen(): number
}

// Scans text fed in chunks of some size, so a line, a CRLF or a lone CR can
// straddle two reads.
export function scanOf(text: string, feeding: { chunk?: number; maxLines?: number } = {}): Scan {
  const bytes = Buffer.from(text, 'utf8')
  const lines: LineRecord[] = []
  const onLine = (...[offset = 0, length = 0, high = 0, low = 0]: number[]): void =>
    void lines.push({ offset, length, high, low })
  const options =
    feeding.maxLines === undefined ? { onLine } : { onLine, maxLines: feeding.maxLines }
  const scanner: LegacyScanner = run(scanning.createLineScanner, options)
  const step = feeding.chunk ?? Math.max(1, bytes.length)
  for (let fed = 0; fed < bytes.length && !scanner.full(); fed += step) {
    scanner.push(bytes.subarray(fed, Math.min(bytes.length, fed + step)))
  }
  scanner.end()
  return {
    lines,
    texts: lines.map((line) => bytes.toString('utf8', line.offset, line.offset + line.length)),
    isFull: scanner.full(),
    count: scanner.count(),
    bytesSeen: scanner.bytesSeen()
  }
}

// ── aligning two files by their lines' digests ───────────────────────────────

export interface Run {
  readonly isSame: boolean
  // Where the run starts on each side, and how many lines it takes of each.
  readonly leftStart: number
  readonly leftCount: number
  readonly rightStart: number
  readonly rightCount: number
}

export interface Alignment {
  readonly runs: Run[]
  // How many numbers the runs cross to a window as: five a run.
  readonly packedLength: number
  readonly additions: number
  readonly deletions: number
  // A region was neither anchorable nor affordable, and is aligned by row.
  readonly isApproximate: boolean
}

interface Budget {
  readonly lcsBudget?: number
  readonly maxRuns?: number
}

const sideOf = (lines: readonly string[]): object => ({
  ['hi']: Uint32Array.from(lines, (line) => digestOf(line).high),
  ['lo']: Uint32Array.from(lines, (line) => digestOf(line).low),
  count: lines.length
})

// Five numbers a run: whether it is the same, then where it starts and how
// many lines it takes on each side.
export function runsOf(packed: Int32Array): Run[] {
  const runs: Run[] = []
  for (let first = 0; first < packed.length; first += 5) {
    const [kind, leftStart, leftCount, rightStart, rightCount] = [
      ...packed.subarray(first, first + 5)
    ]
    runs.push({ isSame: kind === 1, ...boundsOf(leftStart, leftCount, rightStart, rightCount) })
  }
  return runs
}

function boundsOf(
  ...[leftStart = 0, leftCount = 0, rightStart = 0, rightCount = 0]: (number | undefined)[]
): Omit<Run, 'isSame'> {
  return { leftStart, leftCount, rightStart, rightCount }
}

export function alignmentOf(
  ...[left, right, budget]: [readonly string[], readonly string[], Budget?]
): Alignment {
  const sides = [sideOf(left), sideOf(right)]
  const told: { runs: Int32Array; additions: number; deletions: number; ['approximate']: boolean } =
    budget === undefined
      ? run(aligning.diffDigests, ...sides)
      : run(aligning.diffDigests, ...sides, budget)
  return {
    runs: runsOf(told.runs),
    packedLength: told.runs.length,
    additions: told.additions,
    deletions: told.deletions,
    isApproximate: told.approximate
  }
}

// ── a file's line index ──────────────────────────────────────────────────────

export const MAX_INDEXED_LINES: number = indexing.MAX_INDEXED_LINES
export const MAX_LINE_BYTES: number = indexing.MAX_LINE_BYTES

export interface FileIndex {
  readonly count: number
  readonly offsets: number[]
  readonly lengths: number[]
  readonly digests: Digest[]
  readonly bytesScanned: number
  readonly isTruncated: boolean
  // Lines [from, until), read back from the file.
  lines(from: number, until: number): Promise<string[]>
}

interface LegacyIndex {
  count: number
  offsets: Float64Array
  lengths: Uint32Array
  ['hi']: Uint32Array
  ['lo']: Uint32Array
  bytesScanned: number
  ['truncated']: boolean
}

export async function indexOf(
  path: string,
  reading?: { maxLines?: number; chunkSize?: number }
): Promise<FileIndex> {
  const walked: Promise<LegacyIndex> =
    reading === undefined ? run(indexing.indexFile, path) : run(indexing.indexFile, path, reading)
  const index = await walked
  return {
    count: index.count,
    offsets: [...index.offsets],
    lengths: [...index.lengths],
    digests: [...index.hi].map((high, line) => ({ high, low: index.lo[line] ?? 0 })),
    bytesScanned: index.bytesScanned,
    isTruncated: index.truncated,
    lines: (from, until) => run(indexing.readLines, index, from, until)
  }
}

// ── a window of lines, as a request states it ────────────────────────────────

export const MAX_WINDOW_ROWS: number = windows.MAX_WINDOW_ROWS

export type Window =
  | { readonly side: 'left' | 'right'; readonly from: number; readonly to: number }
  | { readonly refusal: string }

export function windowOf(asked: unknown, counts: { left: number; right: number }): Window {
  const told: { error?: string; side: 'left' | 'right'; from: number; to: number } = run(
    windows.validateWindow,
    asked,
    counts
  )
  return told.error === undefined
    ? { side: told.side, from: told.from, to: told.to }
    : { refusal: told.error }
}

// ── decoding a file's bytes ──────────────────────────────────────────────────

export interface Decoded {
  readonly content: string
  readonly encoding: string
}

// With the encoding a detector guessed, which the platform may not know.
export const decodedAs = (bytes: Uint8Array, label: string | null): Decoded =>
  run(decoding.decodeBuffer, bytes, label)
export const decodedText = (bytes: Uint8Array): Decoded => run(decoding.decodeText, bytes)

// ── files opened together ────────────────────────────────────────────────────

// Collects files opened within a span of each other; answers what takes one.
export function batchOpener(
  deliver: (paths: string[]) => void,
  spanMs: number
): (path: string) => void {
  return run(batching.batchOpenFiles, deliver, spanMs)
}

// ── checksums ────────────────────────────────────────────────────────────────

export const ALGORITHMS: readonly string[] = hashing.ALGORITHMS
export const hashesOf = (bytes: Uint8Array): Record<string, string> =>
  run(hashing.hashBuffer, bytes)
export const fileHashes = (path: string): Promise<Record<string, string>> =>
  run(hashing.hashFile, path)
