import type { CapturePage } from './CapturePage'
import { CAPTURE_SELECTOR } from './captureSelector'
import { STAGE_SELECTOR } from './stageSelector'

// What is photographed: a stage where one is up, the column otherwise.
export function regionNode(page: CapturePage): unknown {
  return page.querySelector(STAGE_SELECTOR) ?? page.querySelector(CAPTURE_SELECTOR)
}
