interface Step {
  readonly offset: number
  // Where reading goes on after the name: just past its first pointer, if it has one.
  readonly end: number
  readonly jumps: number
  readonly size: number
  readonly labels: readonly string[]
}

const POINTER = 0xc0
const POINTER_OFFSET = 0x3f
const MAX_JUMPS = 16
const MAX_LABEL = 63
const MAX_NAME_BYTES = 255
const UNSET = -1

// A name may point back into the packet. One that points at itself would
// never end, so only so many are followed.
function afterPointer(bytes: Buffer, step: Step): Step {
  const { offset } = step
  const jumps = step.jumps + 1
  if (offset + 1 >= bytes.length || jumps > MAX_JUMPS) throw new Error('bad-pointer')
  const target = ((bytes.readUInt8(offset) & POINTER_OFFSET) << 8) | bytes.readUInt8(offset + 1)
  return { ...step, offset: target, jumps, end: step.end === UNSET ? offset + 2 : step.end }
}

function afterLabel(bytes: Buffer, step: Step): Step {
  const { offset } = step
  const length = bytes.readUInt8(offset)
  if (length > MAX_LABEL || offset + 1 + length > bytes.length) throw new Error('bad-label')
  const size = step.size + 1 + length
  if (size > MAX_NAME_BYTES) throw new Error('name-too-long')
  const label = bytes.toString('utf8', offset + 1, offset + 1 + length)
  return { ...step, offset: offset + 1 + length, size, labels: [...step.labels, label] }
}

const isPointer = (bytes: Buffer, offset: number): boolean =>
  (bytes.readUInt8(offset) & POINTER) === POINTER

// A dotted name read from a packet, and where reading goes on after it.
export function dnsNameAt(bytes: Buffer, start: number): { name: string; end: number } {
  let step: Step = { offset: start, end: UNSET, jumps: 0, size: 0, labels: [] }
  while (step.offset < bytes.length && bytes.readUInt8(step.offset) !== 0) {
    step = isPointer(bytes, step.offset) ? afterPointer(bytes, step) : afterLabel(bytes, step)
  }
  if (step.offset >= bytes.length) throw new Error('truncated')
  return { name: step.labels.join('.'), end: step.end === UNSET ? step.offset + 1 : step.end }
}
