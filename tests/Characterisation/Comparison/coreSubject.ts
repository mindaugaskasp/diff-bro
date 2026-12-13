// The one file that knows where the comparison's main-side cores live: the
// line scanner and its digests, the alignment of two digest sequences, the
// index of a file on disk, the policy for a window of lines, decoding a
// file's bytes, batching files opened together, and checksums. The suites
// beside it are frozen through the conversion; only these bindings move.

import { batchOpenFiles } from '../../../src/Modules/Comparison/Application/batchOpenFiles'
import { diffDigests } from '../../../src/Modules/Comparison/Domain/Alignment/diffDigests'
import { digestBytes } from '../../../src/Modules/Comparison/Domain/LineIndex/digestBytes'
import type { DigestSide } from '../../../src/Modules/Comparison/Domain/LineIndex/DigestSide'
import { LineParser } from '../../../src/Modules/Comparison/Domain/LineIndex/LineParser'
import { lineWindow } from '../../../src/Modules/Comparison/Domain/LineIndex/lineWindow'
import { HASH_ALGORITHMS } from '../../../src/Modules/Comparison/Domain/FileRead/hashAlgorithms'
import { MAX_INDEXED_LINES as MODULE_INDEXED_LINES } from '../../../src/Modules/Comparison/Domain/LineIndex/maxIndexedLines'
import { MAX_LINE_BYTES as MODULE_LINE_BYTES } from '../../../src/Modules/Comparison/Domain/LineIndex/maxLineBytes'
import { MAX_WINDOW_ROWS as MODULE_WINDOW_ROWS } from '../../../src/Modules/Comparison/Domain/LineIndex/maxWindowRows'
import { decodeBuffer } from '../../../src/Modules/Comparison/Infrastructure/decodeBuffer'
import { decodeText } from '../../../src/Modules/Comparison/Infrastructure/decodeText'
import { hashBuffer } from '../../../src/Modules/Comparison/Infrastructure/hashBuffer'
import { hashFile } from '../../../src/Modules/Comparison/Infrastructure/hashFile'
import { indexedLines } from '../../../src/Modules/Comparison/Infrastructure/indexedLines'
import { indexFile } from '../../../src/Modules/Comparison/Infrastructure/indexFile'

// ── a line's digest, and the scanner that finds lines ────────────────────────

export interface Digest {
  readonly high: number
  readonly low: number
}

interface LineRecord extends Digest {
  // Where the line's content starts, and how many bytes it has, without its
  // terminator.
  readonly offset: number
  readonly length: number
}

export const digestOf = (text: string): Digest => digestBytes(Buffer.from(text))

export interface Scan {
  readonly lines: LineRecord[]
  // The text each record points at, read back out of the bytes scanned.
  readonly texts: string[]
  readonly isFull: boolean
  readonly count: number
  readonly bytesSeen: number
}

// Scans text fed in chunks of some size, so a line, a CRLF or a lone CR can
// straddle two reads.
export function scanOf(text: string, feeding: { chunk?: number; maxLines?: number } = {}): Scan {
  const bytes = Buffer.from(text, 'utf8')
  const lines: LineRecord[] = []
  const parser = new LineParser(
    (offset, length, digest) => void lines.push({ offset, length, ...digest }),
    feeding.maxLines
  )
  const step = feeding.chunk ?? Math.max(1, bytes.length)
  for (let fed = 0; fed < bytes.length && !parser.isFull(); fed += step) {
    parser.push(bytes.subarray(fed, Math.min(bytes.length, fed + step)))
  }
  parser.end()
  return {
    lines,
    texts: lines.map((line) => bytes.toString('utf8', line.offset, line.offset + line.length)),
    isFull: parser.isFull(),
    count: parser.count(),
    bytesSeen: parser.bytesSeen()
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

const sideOf = (lines: readonly string[]): DigestSide => ({
  high: Uint32Array.from(lines, (line) => digestOf(line).high),
  low: Uint32Array.from(lines, (line) => digestOf(line).low),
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
  const told = diffDigests(sideOf(left), sideOf(right), budget)
  return {
    runs: runsOf(told.runs),
    packedLength: told.runs.length,
    additions: told.additions,
    deletions: told.deletions,
    isApproximate: told.isApproximate
  }
}

// ── a file's line index ──────────────────────────────────────────────────────

export const MAX_INDEXED_LINES: number = MODULE_INDEXED_LINES
export const MAX_LINE_BYTES: number = MODULE_LINE_BYTES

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

export async function indexOf(
  path: string,
  reading?: { maxLines?: number; chunkSize?: number }
): Promise<FileIndex> {
  const index = await indexFile(path, reading)
  return {
    count: index.count,
    offsets: [...index.offsets],
    lengths: [...index.lengths],
    digests: [...index.high].map((high, line) => ({ high, low: index.low[line] ?? 0 })),
    bytesScanned: index.bytesScanned,
    isTruncated: index.isTruncated,
    lines: (from, until) => indexedLines(index, from, until)
  }
}

// ── a window of lines, as a request states it ────────────────────────────────

export const MAX_WINDOW_ROWS: number = MODULE_WINDOW_ROWS

export type Window =
  | { readonly side: 'left' | 'right'; readonly from: number; readonly to: number }
  | { readonly refusal: string }

export function windowOf(asked: unknown, counts: { left: number; right: number }): Window {
  const told = lineWindow(asked, counts)
  return told.ok ? told.value : { refusal: told.error }
}

// ── decoding a file's bytes ──────────────────────────────────────────────────

export interface Decoded {
  readonly content: string
  readonly encoding: string
}

// With the encoding a detector guessed, which the platform may not know.
export const decodedAs = (bytes: Uint8Array, label: string | null): Decoded =>
  decodeBuffer(bytes, label)
export const decodedText = (bytes: Uint8Array): Decoded => decodeText(bytes)

// ── files opened together ────────────────────────────────────────────────────

// Collects files opened within a span of each other; answers what takes one.
export function batchOpener(
  deliver: (paths: string[]) => void,
  spanMs: number
): (path: string) => void {
  return batchOpenFiles(deliver, spanMs)
}

// ── checksums ────────────────────────────────────────────────────────────────

export const ALGORITHMS: readonly string[] = HASH_ALGORITHMS
export const hashesOf = (bytes: Uint8Array): Record<string, string> => hashBuffer(bytes)
export const fileHashes = (path: string): Promise<Record<string, string>> => hashFile(path)
