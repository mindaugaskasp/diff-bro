import type { Chunk } from '../Application/Ports/ProgramRunner'
import { withoutAnsi } from '../Domain/Report/withoutAnsi'

export interface Metering {
  readonly maxOutputBytes: number
  readonly onOutput: (chunk: Chunk) => void
  readonly onFull: () => void
}

// Cut at a character boundary: a byte cut through UTF-8 shows as U+FFFD.
function wholeCharsIn(text: string, bytes: number): string {
  return new TextDecoder().decode(Buffer.from(text).subarray(0, bytes), { stream: true })
}

// Passes output on until the limit is used up, both streams counted as one.
export function outputMeter({
  maxOutputBytes,
  onOutput,
  onFull
}: Metering): (stream: Chunk['stream'], raw: string) => void {
  let used = 0
  return (stream, raw) => {
    const room = maxOutputBytes - used
    if (room <= 0) return
    const text = withoutAnsi(raw)
    const size = Buffer.byteLength(text)
    const kept = size <= room ? text : wholeCharsIn(text, room)
    used += Math.min(size, room)
    if (kept !== '') onOutput({ stream, text: kept })
    if (used >= maxOutputBytes) onFull()
  }
}
