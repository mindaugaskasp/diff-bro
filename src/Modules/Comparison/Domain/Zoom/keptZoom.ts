import { ZOOM_DEFAULT } from './zoomDefault'
import { ZOOM_STEPS } from './zoomSteps'

// The level a relaunch comes back to, held to the ends of the ladder.
export function keptZoom(kept: unknown): number {
  const level: unknown =
    typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'level') : undefined
  if (typeof level !== 'number' || !Number.isFinite(level)) return ZOOM_DEFAULT
  return Math.min(Math.max(level, Math.min(...ZOOM_STEPS)), Math.max(...ZOOM_STEPS))
}
