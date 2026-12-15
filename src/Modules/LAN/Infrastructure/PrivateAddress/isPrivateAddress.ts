import { isIPv4, isIPv6 } from 'node:net'

// Each as its first two octets and how many leading bits are fixed.
const V4_PRIVATE: readonly (readonly [number, number, number])[] = [
  [10, 0, 8],
  [172, 16, 12],
  [192, 168, 16],
  [169, 254, 16],
  [127, 0, 8]
]
const ALL_BITS = 0xff_ff_ff_ff
const UNIQUE_LOCAL = { mask: 0xfe_00, prefix: 0xfc_00 }
const LINK_LOCAL = { mask: 0xff_c0, prefix: 0xfe_80 }

function v4ToInt(address: string): number {
  return address.split('.').reduce((sum, part) => (sum << 8) + Number(part), 0) >>> 0
}

function isPrivateV4(address: string): boolean {
  const whole = v4ToInt(address)
  return V4_PRIVATE.some(([first, second, bits]) => {
    const mask = (ALL_BITS << (32 - bits)) >>> 0
    return (whole & mask) >>> 0 === v4ToInt(`${String(first)}.${String(second)}.0.0`)
  })
}

function firstGroupOf(address: string): number {
  const [first = ''] = address.split(':')
  return Number.parseInt(first === '' ? '0' : first, 16)
}

function isPrivateV6(address: string): boolean {
  const lower = address.toLowerCase()
  if (lower === '::1') return true
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)?.[1]
  if (mapped !== undefined) return isIPv4(mapped) && isPrivateV4(mapped)
  const head = firstGroupOf(lower)
  const isUniqueLocal = (head & UNIQUE_LOCAL.mask) === UNIQUE_LOCAL.prefix
  return isUniqueLocal || (head & LINK_LOCAL.mask) === LINK_LOCAL.prefix
}

// Private, link-local or loopback: the only addresses sharing binds to,
// connects to, or reads a packet from.
export function isPrivateAddress(address: unknown): boolean {
  if (typeof address !== 'string') return false
  const [bare = ''] = address.split('%')
  if (isIPv4(bare)) return isPrivateV4(bare)
  return isIPv6(bare) && isPrivateV6(bare)
}
