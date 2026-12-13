import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Codes, Exchange } from '../../Application/Ports/Codes'
import { CODE_ALPHABET } from '../../Domain/Pairing/codeAlphabet'
import { CODE_LENGTH } from '../../Domain/Pairing/codeLength'
import { normalizeCode } from '../../Domain/Pairing/normalizeCode'

const NONCE_BYTES = 32
const CONFIRM_LENGTH = 4

// Each part goes in behind its length, so moving a character between two
// parts is a change.
function digestOfParts(parts: readonly string[]): Buffer {
  const hash = createHash('sha256')
  for (const part of parts) {
    const bytes = Buffer.from(part)
    const length = Buffer.alloc(4)
    length.writeUInt32BE(bytes.length)
    hash.update(length).update(bytes)
  }
  return hash.digest()
}

function codeFrom(digest: Buffer, length: number): string {
  const radix = BigInt(CODE_ALPHABET.length)
  let rest = BigInt(`0x${digest.toString('hex')}`)
  let code = ''
  for (let index = 0; index < length; index += 1) {
    code += CODE_ALPHABET.charAt(Number(rest % radix))
    rest /= radix
  }
  return code
}

function isSameBytes(first: Buffer, second: Buffer): boolean {
  return first.length === second.length && timingSafeEqual(first, second)
}

const commitmentOf = (nonce: string): string =>
  createHash('sha256').update(Buffer.from(nonce, 'base64')).digest('base64')

function isRevealValid(commit: unknown, nonce: unknown): boolean {
  if (typeof commit !== 'string' || typeof nonce !== 'string') return false
  return isSameBytes(Buffer.from(commitmentOf(nonce)), Buffer.from(commit))
}

function isCodeMatch(expected: unknown, typed: unknown): boolean {
  const [first, second] = [normalizeCode(expected), normalizeCode(typed)]
  if (first === null || second === null) return false
  return isSameBytes(Buffer.from(first), Buffer.from(second))
}

const pairingCode = ({ holderFp, adderFp, holderNonce, adderNonce }: Exchange): string =>
  codeFrom(digestOfParts([holderFp, adderFp, holderNonce, adderNonce]), CODE_LENGTH)

// The adder commits to its nonce before it sees the holder's, so someone in
// the middle gets one guess at the code. Both screens then show a second,
// shorter code, and the holder adds only when the two match.
export const pairingCodes: Codes = {
  newNonce: () => randomBytes(NONCE_BYTES).toString('base64'),
  commitmentOf,
  isRevealValid,
  pairingCode,
  confirmCode: (code) =>
    codeFrom(digestOfParts(['diffbro-confirm/1', normalizeCode(code) ?? '']), CONFIRM_LENGTH),
  isCodeMatch
}
