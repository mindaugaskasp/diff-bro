interface Busy {
  readonly isRunning: boolean
  readonly isDialogOpen: boolean
  readonly hasDoneCard: boolean
}

// The release tours offered now: none while anything else holds the
// window.
export function releaseOffer(pending: readonly string[], busy: Busy): readonly string[] {
  return busy.isRunning || busy.isDialogOpen || busy.hasDoneCard ? [] : pending
}
