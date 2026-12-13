import { type Rectangle, screen } from 'electron'
import { readFileSync } from 'node:fs'
import { fieldOf } from '../Legacy/fieldOf'
import { windowStatePath } from './windowStatePath'

// A display's edge is forgiven by this much: a window snapped to it sits
// a few pixels outside.
const EDGE_SLACK = 8

interface Size {
  readonly width: number
  readonly height: number
}

export interface SavedWindowState extends Partial<Size> {
  readonly x?: number
  readonly y?: number
  readonly isMaximized?: boolean
}

const isOnDisplay = (place: Rectangle, area: Rectangle): boolean =>
  place.x >= area.x - EDGE_SLACK &&
  place.y >= area.y - EDGE_SLACK &&
  place.x < area.x + area.width &&
  place.y < area.y + area.height

function placeOf(saved: unknown): Rectangle | null {
  const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((key) => fieldOf(saved, key))
  const isPlaced = [x, y, width, height].every(Number.isFinite)
  return isPlaced
    ? { x: Number(x), y: Number(y), width: Number(width), height: Number(height) }
    : null
}

// The size and place the window last had, or nothing where none was kept. A
// place no connected display holds is dropped, and the size kept.
export function savedWindowState(): SavedWindowState {
  try {
    const saved: unknown = JSON.parse(readFileSync(windowStatePath(), 'utf8'))
    const place = placeOf(saved)
    if (place === null) return {}
    const isVisible = screen.getAllDisplays().some(({ workArea }) => isOnDisplay(place, workArea))
    if (!isVisible) return { width: place.width, height: place.height }
    return { ...place, isMaximized: Boolean(fieldOf(saved, 'maximized')) }
  } catch {
    return {}
  }
}
