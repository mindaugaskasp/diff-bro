// A CRC as eight hex digits.
export function hexCrc(crc: number): string {
  return (crc >>> 0).toString(16).padStart(8, '0')
}
