import { HISTORY_MIN_WIDTH } from './historyMinWidth'
import { HISTORY_WIDTH } from './historyWidth'

// The snippet beside the panel stays the larger of the two.
const MAX_SHARE = 0.6

// How wide the history panel may be dragged, in the space it shares
// with the snippet.
export function clampHistoryWidth(width: unknown, space: number): number {
  const asked = Math.round(Number(width))
  if (!Number.isFinite(asked)) return HISTORY_WIDTH
  const most = Math.max(HISTORY_MIN_WIDTH, Math.floor(space * MAX_SHARE))
  return Math.max(HISTORY_MIN_WIDTH, Math.min(most, asked))
}
