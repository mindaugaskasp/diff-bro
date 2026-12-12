import type { ScryptCost } from './ScryptCost'
import { SCRYPT_MEMORY_CAP } from './scryptMemoryCap'

const MAX_N = 2 ** 20
const MAX_R = 16
const MAX_P = 4

const isWholeWithin = (given: unknown, most: number): given is number =>
  Number.isInteger(given) && Number(given) >= 1 && Number(given) <= most

const isPowerOfTwo = (given: number): boolean => given > 1 && Number.isInteger(Math.log2(given))

function partsOf(recorded: object): ScryptCost | null {
  const [costN, costR, costP] = ['N', 'r', 'p'].map((part): unknown => Reflect.get(recorded, part))
  if (!isWholeWithin(costN, MAX_N) || !isPowerOfTwo(costN)) return null
  return isWholeWithin(costR, MAX_R) && isWholeWithin(costP, MAX_P)
    ? { N: costN, r: costR, p: costP }
    : null
}

// The cost a file recorded, or null when it is malformed or out of bounds, so
// nothing is derived at a cost an attacker chose.
export function costFrom(recorded: unknown): ScryptCost | null {
  if (typeof recorded !== 'object' || recorded === null) return null
  const cost = partsOf(recorded)
  return cost && 128 * cost.N * cost.r <= SCRYPT_MEMORY_CAP ? cost : null
}
