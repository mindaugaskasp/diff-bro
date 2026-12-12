import { ROW_COLORS } from './rowColors'

// What a row paints with, or null when it has no colour.
export function rowColorHex(id: unknown): string | null {
  return ROW_COLORS.find((color) => color.id === id)?.hex ?? null
}
