const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const
const STEP = 1024

// The unit a size is said in: the largest it reaches, bytes at the
// least, and no further than the last.
const unitOf = (bytes: number): number =>
  Math.max(0, Math.min(Math.floor(Math.log(bytes) / Math.log(STEP)), UNITS.length - 1))

// A size a reader can hold in their head. Bytes are whole: "512.0 B"
// reads as a fault of measuring.
export function byteSize(bytes: unknown): string {
  const size = Number(bytes)
  if (!Number.isFinite(size) || size <= 0) return '0 B'
  const unit = unitOf(size)
  const scaled = size / STEP ** unit
  const amount = unit === 0 ? String(Math.round(scaled)) : scaled.toFixed(1)
  return `${amount} ${String(UNITS[unit])}`
}
