const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function tabStopsIn(shell: HTMLElement): HTMLElement[] {
  return [...shell.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.offsetParent !== null
  )
}

interface Ends {
  readonly first: HTMLElement
  readonly last: HTMLElement
}

function endsOf(shell: HTMLElement): Ends | null {
  const stops = tabStopsIn(shell)
  const first = stops.at(0)
  const last = stops.at(-1)
  return first && last ? { first, last } : null
}

// Shift+Tab from here leaves: the first stop, the shell itself, or outside it.
const isBeforeFirst = (active: Element | null, ends: Ends, shell: HTMLElement): boolean =>
  active === ends.first || active === shell || !shell.contains(active)

// Where focus goes when this Tab would carry it out of the shell; null when the
// press stays inside.
function wrapTarget(pressed: KeyboardEvent, shell: HTMLElement): HTMLElement | null {
  const ends = endsOf(shell)
  const active = shell.ownerDocument.activeElement
  if (!ends) return null
  if (!pressed.shiftKey) return active === ends.last ? ends.first : null
  return isBeforeFirst(active, ends, shell) ? ends.last : null
}

// Keeps Tab inside a dialog: the app is still rendered behind its backdrop.
export function trapTab(pressed: KeyboardEvent, shell: HTMLElement): void {
  const target = wrapTarget(pressed, shell)
  if (!target) return
  pressed.preventDefault()
  target.focus()
}
