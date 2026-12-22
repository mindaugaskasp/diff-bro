import { vi } from 'vitest'

const ROW_PX = 42
const HEAD_PX = 30
const STACKED = '.ts-head, .ts-rows > li'

interface LaidOutBox {
  readonly scrollTo: (top: number) => Promise<void>
}

function heightOf(element: Element): number {
  if (element.matches('.ts-head')) return HEAD_PX
  const gap = element instanceof HTMLElement ? Number.parseFloat(element.style.height) : Number.NaN
  return Number.isNaN(gap) ? ROW_PX : gap
}

// How far down the page an element starts: the heights of every header and
// row before it, which is all a tag tree stacks.
function offsetOf(element: Element): number {
  let offset = 0
  for (const stacked of document.querySelectorAll(STACKED)) {
    const isBefore =
      (stacked.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    if (isBefore && !stacked.contains(element)) offset += heightOf(stacked)
  }
  return offset
}

// jsdom lays nothing out. This stands in for a box of the given height that
// scrolls a tag tree, with the row token the stylesheet would have set.
export function laidOutBox(boxSelector: string, viewportHeight: number): LaidOutBox {
  const scrolled = { top: 0 }
  document.documentElement.style.setProperty('--row-h-2', `${String(ROW_PX)}px`)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function height(
    this: Element
  ) {
    return this.matches(boxSelector) ? viewportHeight : 0
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function bounds(
    this: Element
  ) {
    if (this.matches(boxSelector)) return new DOMRect(0, 0, 300, viewportHeight)
    return new DOMRect(0, offsetOf(this) - scrolled.top, 300, heightOf(this))
  })
  return {
    scrollTo: async (top): Promise<void> => {
      scrolled.top = top
      document.querySelector(boxSelector)?.dispatchEvent(new Event('scroll'))
      await Promise.resolve()
      await Promise.resolve()
    }
  }
}

export function clearLayout(): void {
  document.documentElement.style.removeProperty('--row-h-2')
  vi.restoreAllMocks()
}
