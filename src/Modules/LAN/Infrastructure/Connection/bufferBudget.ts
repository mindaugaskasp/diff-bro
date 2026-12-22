export interface BufferBudget {
  // Counts the bytes when they fit; what is turned away is not counted.
  readonly isGranted: (bytes: number) => boolean
  readonly release: (bytes: number) => void
}

// Bytes that connections hold between them, up to a most.
export function bufferBudget(most: number): BufferBudget {
  const held = { bytes: 0 }
  return {
    isGranted: (bytes): boolean => {
      if (held.bytes + bytes > most) return false
      held.bytes += bytes
      return true
    },
    release: (bytes): void => {
      held.bytes = Math.max(0, held.bytes - bytes)
    }
  }
}
