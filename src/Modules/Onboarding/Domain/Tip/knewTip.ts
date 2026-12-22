import type { TipState } from './TipState'
// The tips once one was closed with "Knew this already".
export function knewTip(tips: TipState, id: string): TipState {
  return { ...tips, known: [...new Set([...tips.known, id])] }
}
