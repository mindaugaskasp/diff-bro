import type { EditStep } from './EditStep'
import { oneSidedSteps } from './oneSidedSteps'
import { placementOf } from './placementOf'
import { suffixTableOf } from './suffixTableOf'

function stepsPlacing<TEntry>(entry: TEntry, partner: readonly TEntry[]): EditStep<TEntry>[] {
  if (partner.length === 0) return [{ left: entry, right: null }]
  return partner.map((match) => ({ left: entry, right: match }))
}

// The entries travel in the steps, so nothing downstream looks one up by index.
export function editSteps<TEntry>(
  left: readonly TEntry[],
  right: readonly TEntry[],
  textOf: (entry: TEntry) => string
): EditStep<TEntry>[] {
  const table = suffixTableOf(left.map(textOf), right.map(textOf))
  const steps: EditStep<TEntry>[] = []
  let from = 0
  for (const [place, entry] of left.entries()) {
    const { until, isMatch } = placementOf(table, place, from)
    const partner = right.slice(until, isMatch ? until + 1 : until)
    for (const skipped of oneSidedSteps('right', right.slice(from, until))) steps.push(skipped)
    steps.push(...stepsPlacing(entry, partner))
    from = until + partner.length
  }
  return [...steps, ...oneSidedSteps('right', right.slice(from))]
}
