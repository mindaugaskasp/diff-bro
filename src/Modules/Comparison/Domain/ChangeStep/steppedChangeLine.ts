import type { LineChange } from '../Toolbar/diffLineStats'
import { changeLine } from './changeLine'

interface Step {
  readonly changes: readonly LineChange[]
  readonly line: number
  readonly delta: 1 | -1
}

export function steppedChangeLine({ changes, line, delta }: Step): number | null {
  const lines = changes.map(changeLine)
  const [ahead, wrapped] =
    delta === 1
      ? [lines.find((each) => each > line), lines.at(0)]
      : [lines.findLast((each) => each < line), lines.at(-1)]
  return ahead ?? wrapped ?? null
}
