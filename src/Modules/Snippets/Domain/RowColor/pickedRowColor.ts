import { rowColorId } from './rowColorId'

// What a row wears after a swatch is picked: picking its own colour, or None, clears it.
export function pickedRowColor(current: unknown, picked: string): string | null {
  const wanted = rowColorId(picked)
  return wanted === rowColorId(current) ? null : wanted
}
