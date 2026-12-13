import { HELD_WRITES } from './heldWrites'
import { keepText } from './keepText'

// Ends a hold: writes what it kept, or drops it.
export function releaseWrites(isCommitted: boolean): void {
  const held = HELD_WRITES.takeHeld()
  if (!isCommitted) return
  for (const [name, contents] of held) keepText(name, contents)
}
