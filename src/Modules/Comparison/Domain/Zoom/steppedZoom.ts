import { numberAt } from '../Alignment/numberAt'
import { ZOOM_DEFAULT } from './zoomDefault'
import { ZOOM_STEPS } from './zoomSteps'

// The next level one way: positive in, negative out, zero back to
// unzoomed. It stops at both ends of the ladder. A level not on it, such
// as a stale kept one, is taken for the nearest rung.
export function steppedZoom(current: number, direction: number): number {
  if (direction === 0) return ZOOM_DEFAULT
  const nearest = ZOOM_STEPS.reduce((best, step) =>
    Math.abs(step - current) < Math.abs(best - current) ? step : best
  )
  const next = ZOOM_STEPS.indexOf(nearest) + Math.sign(direction)
  return numberAt(ZOOM_STEPS, Math.min(Math.max(next, 0), ZOOM_STEPS.length - 1), ZOOM_DEFAULT)
}
