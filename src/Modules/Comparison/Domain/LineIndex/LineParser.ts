import type { Digest } from './Digest'
import { DigestBuilder } from './DigestBuilder'

const LINE_FEED = 0x0a
const CARRIAGE_RETURN = 0x0d

// One line found: where its content starts, how many bytes it has without
// its terminator, and its digest.
export type LineSink = (offset: number, length: number, digest: Digest) => void

// Parses a byte stream into lines: fed chunks in order, then ended. No file here,
// so a line, a CRLF or a lone CR straddling two reads can be tested.
//
// Lines are git's, not an editor's: a terminator ends the line it follows,
// so "a\n" is one line and "a\nb" is two. Only LF terminates; a CR is
// content unless it comes right before an LF, which keeps a CRLF file from
// showing a stray carriage return on every line.
export class LineParser {
  private readonly hash = new DigestBuilder()
  private offset = 0
  private lineStart = 0
  private lineLength = 0
  // A CR is held back until the next byte says whether it was a terminator.
  // It is held across pushes, which is the CRLF that straddles two reads.
  private hasHeldReturn = false
  private isLineTouched = false
  private lines = 0
  private hasOverflowed = false

  public constructor(
    private readonly onLine: LineSink,
    private readonly maxLines = Infinity
  ) {}

  // Indexed, and not iterated: this loop sees every byte of a file.
  public push(chunk: Uint8Array): void {
    const { length } = chunk
    for (let index = 0; index < length && !this.hasOverflowed; index += 1) {
      this.take(Number(chunk[index]))
      this.offset += 1
    }
  }

  public end(): void {
    this.releaseReturn()
    if (this.isLineTouched) this.emit(this.offset)
  }

  // The line cap was reached: the caller stops reading and does not scan
  // the rest of a file it cannot index.
  public isFull(): boolean {
    return this.hasOverflowed
  }

  public count(): number {
    return this.lines
  }

  public bytesSeen(): number {
    return this.offset
  }

  private take(byte: number): void {
    this.isLineTouched = true
    if (byte === LINE_FEED) {
      this.hasHeldReturn = false
      this.emit(this.offset + 1)
    } else {
      this.releaseReturn()
      if (byte === CARRIAGE_RETURN) this.hasHeldReturn = true
      else this.absorb(byte)
    }
  }

  // A CR that was not followed by an LF is content after all.
  private releaseReturn(): void {
    if (this.hasHeldReturn) this.absorb(CARRIAGE_RETURN)
    this.hasHeldReturn = false
  }

  private absorb(byte: number): void {
    this.hash.absorb(byte)
    this.lineLength += 1
  }

  private emit(nextStart: number): void {
    if (this.lines >= this.maxLines) this.hasOverflowed = true
    else {
      this.onLine(this.lineStart, this.lineLength, this.hash.digest())
      this.lines += 1
    }
    this.lineStart = nextStart
    this.lineLength = 0
    this.isLineTouched = false
    this.hash.reset()
  }
}
