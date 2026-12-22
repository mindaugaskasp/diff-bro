import { MAX_CAPTURE_SIDE } from './maxCaptureSide'
import { MIN_CAPTURE_SIDE } from './minCaptureSide'
import type { Rect } from './Rect'
import type { Size } from './Size'

const fieldOf = (held: unknown, name: string): unknown =>
  typeof held === 'object' && held !== null ? Reflect.get(held, name) : undefined

// A whole number of pixels, or null for what is no finite number.
function pixelsOf(held: unknown, name: string): number | null {
  const stated = fieldOf(held, name)
  return typeof stated === 'number' && Number.isFinite(stated) ? Math.round(stated) : null
}

function sizeOf(held: unknown): Size | null {
  const [width, height] = [pixelsOf(held, 'width'), pixelsOf(held, 'height')]
  return width === null || height === null ? null : { width, height }
}

// Where a span starts and how long it is, kept inside a length and under
// the most a side may be.
function spanWithin(start: number, length: number, limit: number): [number, number] {
  const from = Math.min(Math.max(start, 0), limit)
  return [from, Math.min(length, limit - from, MAX_CAPTURE_SIDE)]
}

// The area a window asked to be photographed, kept inside its own page.
// The request is the window's and is not trusted: it must not make the
// page be read outside itself, a picture of absurd size be held, or a
// number that is none reach the camera. Null for what cannot be taken.
export function captureArea(rect: unknown, bounds: unknown): Rect | null {
  const [asked, page] = [sizeOf(rect), sizeOf(bounds)]
  const [left, top] = [pixelsOf(rect, 'x'), pixelsOf(rect, 'y')]
  if (!asked || !page || left === null || top === null) return null
  const [x, width] = spanWithin(left, asked.width, page.width)
  const [y, height] = spanWithin(top, asked.height, page.height)
  return Math.min(width, height) < MIN_CAPTURE_SIDE ? null : { x, y, width, height }
}
