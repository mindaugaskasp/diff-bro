const UUID_BYTES = 16
const DASH_AFTER = [3, 5, 7, 9]

export function uuidText(bytes: Uint8Array): string {
  return Array.from(bytes.subarray(0, UUID_BYTES), (byte, index) => {
    const pair = byte.toString(16).padStart(2, '0')
    return DASH_AFTER.includes(index) ? `${pair}-` : pair
  }).join('')
}
