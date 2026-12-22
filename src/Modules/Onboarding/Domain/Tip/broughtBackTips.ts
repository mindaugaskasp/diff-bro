import type { TipState } from './TipState'
// The tips with those that were known brought back; those only seen stay
// seen.
export function broughtBackTips(tips: TipState): TipState {
  return { ...tips, known: [], seen: tips.seen.filter((id) => !tips.known.includes(id)) }
}
