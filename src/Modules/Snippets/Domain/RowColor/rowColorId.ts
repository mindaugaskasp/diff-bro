import { ROW_COLORS } from './rowColors'

// The kept name, or null for no colour: a hand-edited library, a name
// retired from the palette or an inherited key is no colour.
export function rowColorId(id: unknown): string | null {
  return typeof id === 'string' && ROW_COLORS.some((color) => color.id === id) ? id : null
}
