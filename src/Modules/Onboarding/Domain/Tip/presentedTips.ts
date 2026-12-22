import type { TipState } from './TipState'
// The tips once one was shown today.
export function presentedTips(tips: TipState, id: string, today: string | null): TipState {
  return { ...tips, seen: [...new Set([...tips.seen, id])], shownOn: today }
}
