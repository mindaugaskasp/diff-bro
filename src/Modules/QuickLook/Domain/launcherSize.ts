import type { Size } from './Geometry'

// One card for every job: the launcher never resizes under its reader.
const CARD: Size = { width: 760, height: 480 }
// Air left round the card, so that it never runs edge to edge.
const SCREEN_MARGIN = 80
const SMALLEST: Size = { width: 420, height: 320 }

const fit = (side: 'width' | 'height', available: number | undefined): number =>
  available === undefined || !Number.isFinite(available)
    ? CARD[side]
    : Math.round(Math.min(CARD[side], Math.max(SMALLEST[side], available - SCREEN_MARGIN)))

// The size of the launcher, never larger than the display that holds it.
export function launcherSize(workArea?: Partial<Size>): Size {
  return { width: fit('width', workArea?.width), height: fit('height', workArea?.height) }
}
