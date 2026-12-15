import type { Bitmap } from '../Domain/Bitmap'
import { captureArea } from '../Domain/captureArea'
import { pngDimensions } from '../Domain/pngDimensions'
import { shotSize } from '../Domain/shotSize'
import type { Page } from './Ports/CapturePorts'

// One shot of an area of a page, kept as raw rows; null where the area
// cannot be taken, the page gave nothing back, or the rows' size cannot
// be accounted for.
export async function shootStrip(page: Page, rect: unknown): Promise<Bitmap | null> {
  const area = captureArea(rect, page.contentSize())
  const shot = area && (await page.shoot(area))
  if (!area || !shot) return null
  const scaleFactor = page.scaleFactor()
  const rows = shot.rows(scaleFactor)
  const expected = {
    width: Math.round(area.width * scaleFactor),
    height: Math.round(area.height * scaleFactor)
  }
  const size = shotSize(rows.length, expected, () => pngDimensions(shot.png(scaleFactor)))
  return size && { rows, ...size }
}
