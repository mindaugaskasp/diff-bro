import type { TipState } from './TipState'
// A tip shows once a day, while tips are on.
export function isTipDue(tips: TipState, today: string): boolean {
  return tips.on && tips.shownOn !== today
}
