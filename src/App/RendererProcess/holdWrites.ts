import { HELD_WRITES } from './heldWrites'

export function holdWrites(names: readonly string[]): void {
  HELD_WRITES.hold(names)
}
