interface Busy {
  readonly isRunning: boolean
  readonly hasDoneCard: boolean
  readonly hasReleaseCard: boolean
  readonly isDialogOpen: boolean
  readonly isOffering: boolean
  readonly isFirstDay: boolean
}

// Whether the window is free for a tip: no tour, no card, no dialog, and
// not the first day the tour is offered.
export function isTipQuiet(busy: Busy): boolean {
  const isHeld = busy.isRunning || busy.hasDoneCard || busy.hasReleaseCard || busy.isDialogOpen
  return !isHeld && !(busy.isOffering && busy.isFirstDay)
}
