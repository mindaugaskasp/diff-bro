import { resolveSelector } from './resolveSelector'
import type { ScreenRect } from './ScreenRect'
import type { TourStep } from '../Tour/TourStep'

export interface Ring {
  readonly rect: ScreenRect
  readonly ['zone']: boolean
}

export interface Placement {
  readonly step: TourStep
  readonly rect: ScreenRect
  readonly rings: readonly Ring[]
}

type Examples = Readonly<Partial<Record<string, string>>> | null
type Measure = (selector: string) => ScreenRect | null

const ringsOf = (...[step, rect, measured]: [TourStep, ScreenRect, ScreenRect[]]): Ring[] => [
  ...(step.ring === false ? [] : [{ rect, zone: step.zone === true }]),
  ...measured.map((box) => ({ rect: box, zone: false }))
]

// Where the coach mark goes and what it rings. A step's alt wins while its
// target is on screen: the Fill in dialog takes over from the Copy button.
export function placeStep(
  ...[step, examples, measure]: [TourStep, Examples, Measure]
): Placement | null {
  const altRect = step.alt ? measure(step.alt.target) : null
  if (step.alt && altRect) return { step: { ...step, ...step.alt }, rect: altRect, rings: [] }
  const rect = measure(resolveSelector(step.target, examples))
  if (!rect) return null
  const also = (step.also ?? [])
    .map((selector) => measure(resolveSelector(selector, examples)))
    .filter((box) => box !== null)
  return { step, rect, rings: ringsOf(step, rect, also) }
}
