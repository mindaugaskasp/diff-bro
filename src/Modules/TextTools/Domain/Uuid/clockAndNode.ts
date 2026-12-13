const FIRST = 8
const END = 16

// The last eight bytes of a version 1 or 6 UUID: a random clock sequence under
// the RFC variant, and a random node with the multicast bit set so it never
// clashes with a real MAC address (RFC 4122 §4.5).
export function clockAndNode(random: Uint8Array): number[] {
  const [clock = 0, sequence = 0, node = 0, ...rest] = random.subarray(FIRST, END)
  return [(clock & 0x3f) | 0x80, sequence, node | 0x01, ...rest]
}
