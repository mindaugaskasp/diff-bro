interface Saving {
  readonly snapshot: () => unknown
  readonly write: (state: unknown) => void
  readonly isGone: () => boolean
  readonly delayMs?: number
}

// The window's place and size, written a little after it stops moving.
// Closing cancels a keepState still pending, which would otherwise fire on a
// destroyed window.
export function createStateSaver({ snapshot, write, isGone, delayMs = 500 }: Saving): {
  soon: () => void
  now: () => void
} {
  const timer: { id: ReturnType<typeof setTimeout> | null } = { id: null }
  const keepState = (): void => {
    if (!isGone()) write(snapshot())
  }
  return {
    soon: (): void => {
      if (timer.id) clearTimeout(timer.id)
      timer.id = setTimeout(keepState, delayMs)
    },
    now: (): void => {
      if (timer.id) clearTimeout(timer.id)
      timer.id = null
      keepState()
    }
  }
}
