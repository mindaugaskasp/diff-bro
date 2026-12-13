import { steppedZoom } from './steppedZoom'

// Whether one more step that way would change anything.
export function canZoom(current: number, direction: number): boolean {
  return steppedZoom(current, direction) !== current
}
