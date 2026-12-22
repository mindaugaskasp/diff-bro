import { compareVersions } from '../Release/compareVersions'
import type { Tip } from './Tip'
import type { TipState } from './TipState'

const minorOf = (version: unknown): string => String(version).split('.').slice(0, 2).join('.')

// The tips still to show, the running release's own first, the newest of
// them first.
export function tipQueue(tips: TipState, registry: readonly Tip[], appVersion: string): string[] {
  const open = registry
    .filter((tip) => tip.release !== true || compareVersions(tip.introducedIn, appVersion) <= 0)
    .filter((tip) => !tips.seen.includes(tip.id) && !tips.known.includes(tip.id))
  const isFront = (tip: Tip): boolean =>
    tip.release === true && minorOf(tip.introducedIn) === minorOf(appVersion)
  const front = open
    .filter((tip) => isFront(tip))
    .toSorted((first, second) => compareVersions(second.introducedIn, first.introducedIn))
  return [...front, ...open.filter((tip) => !isFront(tip))].map((tip) => tip.id)
}
