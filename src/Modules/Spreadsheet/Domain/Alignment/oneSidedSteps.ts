import type { EditStep } from './EditStep'

export function oneSidedSteps<TEntry>(
  side: 'left' | 'right',
  entries: readonly TEntry[]
): EditStep<TEntry>[] {
  return entries.map((entry) =>
    side === 'left' ? { left: entry, right: null } : { left: null, right: entry }
  )
}
