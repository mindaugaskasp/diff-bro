import { HELD_WRITES } from './heldWrites'
import { keepText } from './keepText'

export function storeText(name: string, contents: string): void {
  if (HELD_WRITES.isHeld(name)) HELD_WRITES.keep(name, contents)
  else keepText(name, contents)
}
