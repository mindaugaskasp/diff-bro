const UUID_BYTES = 16

// Missing or unreadable digits read as zero.
export function uuidBytes(uuid: string): Uint8Array {
  const hex = uuid.replaceAll(/[^0-9a-f]/gi, '')
  return Uint8Array.from(
    { length: UUID_BYTES },
    (_unused, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) || 0
  )
}
