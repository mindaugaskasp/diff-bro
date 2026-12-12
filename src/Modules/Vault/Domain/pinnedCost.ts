import type { ScryptCost } from './ScryptCost'

// The scrypt cost of everything written from here on, well above Node's own.
// It travels in each envelope, so a file still opens after the pin changes.
export const PINNED_COST: ScryptCost = { N: 2 ** 17, r: 8, p: 1 }
