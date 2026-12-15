import type { Tour } from './Tour'
import { TOURS } from './tours'

export function tourById(id: unknown): Tour | null {
  return TOURS.find((tour) => tour.id === id) ?? null
}
