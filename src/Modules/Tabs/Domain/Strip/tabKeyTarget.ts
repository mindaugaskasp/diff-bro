import { adjacentTabId } from './adjacentTabId'

interface Identified {
  readonly id: string
}

interface KeyPress {
  readonly id: string
  readonly key: string
  // The tabs are stacked: Up and Down step, where Left and Right do on a strip.
  readonly isColumn: boolean
}

const STEPS: Readonly<Record<string, readonly [isColumnKey: boolean, delta: number]>> = {
  ['ArrowUp']: [true, -1],
  ['ArrowDown']: [true, 1],
  ['ArrowLeft']: [false, -1],
  ['ArrowRight']: [false, 1]
}

const EDGES: Readonly<Record<string, number>> = { ['Home']: 0, ['End']: -1 }

function edgeId(tabs: readonly Identified[], key: string): string | null {
  const place = EDGES[key]
  return place === undefined ? null : (tabs.at(place)?.id ?? null)
}

function stepId(tabs: readonly Identified[], pressed: KeyPress): string | null {
  const step = STEPS[pressed.key]
  return step?.[0] === pressed.isColumn ? adjacentTabId(tabs, pressed.id, step[1]) : null
}

// The tab a key pressed on a tab goes to, or null where the key is not one
// that moves along the tabs or there is nowhere to go.
export function tabKeyTarget(tabs: readonly Identified[], pressed: KeyPress): string | null {
  return edgeId(tabs, pressed.key) ?? stepId(tabs, pressed)
}
