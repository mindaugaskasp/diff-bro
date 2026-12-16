import { LAUNCHER } from './launcher'
import { LAUNCHER_ROUTE } from './launcherRoute'

// forward keeps the moves coming, so the page hears the pointer return to the card.
export function letPointerThrough(isLetThrough: boolean): void {
  const launcher = LAUNCHER.current()
  if (LAUNCHER_ROUTE !== 'overlay' || launcher === null) return
  launcher.setIgnoreMouseEvents(isLetThrough, { forward: true })
}
