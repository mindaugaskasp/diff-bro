import type { WireSheet } from '../Contract/WireSheetSchema'

const isWireSheet = (held: unknown): held is WireSheet =>
  typeof held === 'object' && held !== null && typeof Reflect.get(held, 'name') === 'string'

// The sheets among what a comparison holds for a side. They were checked
// where they crossed from main; here they are only told from what is not
// a sheet at all.
export function wireSheets(held: readonly unknown[]): WireSheet[] {
  return held.filter(isWireSheet)
}
