import type { Digest } from './Digest'

const OFFSET_HIGH = 0xcbf29ce4
const OFFSET_LOW = 0x84222325
const PRIME_HIGH = 0x00000100
const PRIME_LOW = 0x000001b3
const WORD = 0xffff
const PRIME_LOW_WORD = PRIME_LOW & WORD
const PRIME_HIGH_WORD = PRIME_LOW >>> 16

// Builds a line's digest a byte at a time: 64-bit FNV-1a, held as two 32-bit
// lanes in fields, so a scan over millions of bytes allocates nothing.
export class DigestBuilder {
  private high = OFFSET_HIGH
  private low = OFFSET_LOW

  public reset(): void {
    this.high = OFFSET_HIGH
    this.low = OFFSET_LOW
  }

  // Exact multiply of the lanes by the prime, keeping the low 64 bits. Split
  // into 16-bit words so every partial product stays inside the 53 bits a
  // number holds exactly.
  public absorb(byte: number): void {
    const low = (this.low ^ byte) >>> 0
    const lowWord = low & WORD
    const highWord = low >>> 16
    const first = lowWord * PRIME_LOW_WORD
    const second = highWord * PRIME_LOW_WORD + (first >>> 16)
    const third = lowWord * PRIME_HIGH_WORD + (second & WORD)
    const carry = highWord * PRIME_HIGH_WORD + (second >>> 16) + (third >>> 16)
    this.high = (carry + Math.imul(this.high, PRIME_LOW) + Math.imul(low, PRIME_HIGH)) >>> 0
    this.low = (((third & WORD) << 16) | (first & WORD)) >>> 0
  }

  public digest(): Digest {
    return { high: this.high, low: this.low }
  }
}
