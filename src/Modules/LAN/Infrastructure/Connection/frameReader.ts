import { FRAME_LIMITS } from '../../Domain/Frame/frameLimits'
import type { Header } from '../../Domain/Frame/Header'
import { isValidHeader } from '../../Domain/Frame/isValidHeader'
import type { Frame } from '../../Application/Ports/Frame'
import type { BufferBudget } from './bufferBudget'

interface Pending {
  readonly header: Header
  readonly bodyStart: number
  readonly end: number
}

interface State {
  chunks: Buffer[]
  size: number
  pending: Pending | null
}

export interface FrameReader {
  // The frames a chunk completed. Throws for bytes that are not a frame it takes.
  readonly push: (chunk: Buffer) => Frame[]
  readonly isMidFrame: () => boolean
  // Gives back what a frame cut short was holding of the budget.
  readonly release: () => void
}

interface Gate {
  readonly isAccepted: (header: Header) => boolean
  readonly budget: BufferBudget
}

const UNMETERED: BufferBudget = { isGranted: () => true, release: () => undefined }

const LENGTH_BYTES = 4
const LENGTHS_BYTES = LENGTH_BYTES * 2

function parsedHeader(bytes: Buffer): Header {
  let header: unknown
  try {
    header = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new Error('bad-frame')
  }
  if (!isValidHeader(header)) throw new Error('bad-frame')
  return header
}

// Chunks are joined once the bytes a step needs have all arrived, never on every chunk.
function joinedTo(state: State, needed: number): Buffer | null {
  if (state.size < needed) return null
  const [first = Buffer.alloc(0)] = state.chunks
  if (first.length >= needed) return first
  const joined = Buffer.concat(state.chunks)
  Object.assign(state, { chunks: [joined] })
  return joined
}

const bodyLimitOf = (header: Header): number => (header.type === 'item' ? FRAME_LIMITS.sealed : 0)

// The header's bytes once they are all in; its length is checked against the
// cap before any of it is buffered.
function headerBytes(state: State): Buffer | null {
  const headerLength = joinedTo(state, LENGTH_BYTES)?.readUInt32BE(0)
  if (headerLength === undefined) return null
  if (headerLength > FRAME_LIMITS.header) throw new Error('frame-too-large')
  return joinedTo(state, LENGTHS_BYTES + headerLength)
}

// The sender is asked about, the body's length checked against the cap and
// its bytes taken from the budget, before a byte of the body is kept.
function headOf(state: State, { isAccepted, budget }: Gate): Pending | null {
  const head = headerBytes(state)
  if (!head) return null
  const bodyStart = LENGTHS_BYTES + head.readUInt32BE(0)
  const header = parsedHeader(head.subarray(LENGTH_BYTES, bodyStart - LENGTH_BYTES))
  if (!isAccepted(header)) throw new Error('not-accepted')
  const bodyLength = head.readUInt32BE(bodyStart - LENGTH_BYTES)
  if (bodyLength > bodyLimitOf(header)) throw new Error('frame-too-large')
  if (!budget.isGranted(bodyLength)) throw new Error('buffer-full')
  return { header, bodyStart, end: bodyStart + bodyLength }
}

// The body is copied out: what arrived may be overwritten by the next read.
function frameFrom(bytes: Buffer, { header, bodyStart, end }: Pending): Frame {
  return { header, body: end > bodyStart ? Buffer.from(bytes.subarray(bodyStart, end)) : null }
}

const heldBy = (pending: Pending): number => pending.end - pending.bodyStart

function takenFrame(state: State, gate: Gate): Frame | null {
  const pending = state.pending ?? headOf(state, gate)
  Object.assign(state, { pending })
  const bytes = pending && joinedTo(state, pending.end)
  if (!bytes) return null
  const rest = bytes.subarray(pending.end)
  Object.assign(state, { chunks: rest.length > 0 ? [rest] : [], size: rest.length, pending: null })
  gate.budget.release(heldBy(pending))
  return frameFrom(bytes, pending)
}

export function frameReader(
  isAccepted: Gate['isAccepted'] = () => true,
  budget: BufferBudget = UNMETERED
): FrameReader {
  const state: State = { chunks: [], size: 0, pending: null }
  const gate = { isAccepted, budget }
  return {
    push: (chunk): Frame[] => {
      state.chunks.push(chunk)
      state.size += chunk.length
      const frames: Frame[] = []
      for (let frame = takenFrame(state, gate); frame; frame = takenFrame(state, gate)) {
        frames.push(frame)
      }
      return frames
    },
    isMidFrame: () => state.size > 0,
    release: (): void => {
      if (state.pending) budget.release(heldBy(state.pending))
      state.pending = null
    }
  }
}
