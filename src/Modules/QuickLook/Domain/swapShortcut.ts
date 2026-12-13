import { isValidAccelerator } from '../../../Shared/Kernel/isValidAccelerator'

interface Swap {
  readonly current: string | null
  readonly next: unknown
  // Whether the system took the binding on.
  hasRegistered: (accelerator: string) => boolean
  unregister: (accelerator: string) => void
}

type Swapped =
  | { readonly ok: true; readonly current: string | null }
  | {
      readonly ok: false
      readonly current: string | null
      readonly error: 'invalid' | 'unavailable'
    }

function isTaken(swap: Swap, accelerator: string): boolean {
  try {
    return swap.hasRegistered(accelerator)
  } catch {
    return false
  }
}

// Moves the global shortcut, keeping the old one alive unless the new
// one takes. Registering first is the point: dropping the old binding
// first left the launcher out of reach whenever another app owned the
// new one.
export function swapShortcut(swap: Swap): Swapped {
  const { current, next } = swap
  if (!isValidAccelerator(next)) return { ok: false, error: 'invalid', current }
  if (next === current) return { ok: true, current }
  if (!isTaken(swap, next)) return { ok: false, error: 'unavailable', current }
  if (current !== null) swap.unregister(current)
  return { ok: true, current: next }
}
