import type { Alignment } from '../../Domain/Alignment/diffDigests'
import type { DigestSide } from '../../Domain/LineIndex/DigestSide'
import type { LineIndex } from '../../Domain/LineIndex/LineIndex'

// What turns bytes and files into what a window is shown.
export interface Readers {
  readonly decodeText: (bytes: Uint8Array) => { content: string; encoding: string }
  // A workbook's sheets; throws or rejects for one that does not parse.
  // Hostile binary input, so it is parsed in main and never in a window. The
  // bytes are given up: a reader may hand them to another thread.
  readonly workbookSheets: (
    bytes: Uint8Array,
    maxInputBytes: number
  ) => unknown[] | Promise<unknown[]>
  readonly indexFile: (path: string) => Promise<LineIndex>
  readonly indexedLines: (
    ...asked: [index: LineIndex, from: number, until: number]
  ) => Promise<string[]>
  readonly diffDigests: (left: DigestSide, right: DigestSide) => Alignment
  // A file's identity on disk, its size and when it last changed: an index
  // kept under it is used again, and an edited file is indexed again.
  readonly stampOf: (path: string) => Promise<string>
}
