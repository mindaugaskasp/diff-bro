import { vi } from 'vitest'

interface Box {
  readonly left: number
  readonly width: number
}

const NO_BOX: Box = { left: 0, width: 0 }

// jsdom lays nothing out: gives every element matching a selector the box named for it.
export function layoutOf(layout: {
  readonly available: number
  readonly boxes: Readonly<Record<string, Box>>
}): void {
  const boxOf = (element: Element): Box =>
    Object.entries(layout.boxes).find(([selector]) => element.matches(selector))?.[1] ?? NO_BOX
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => layout.available)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function boxed(
    this: Element
  ): DOMRect {
    const box = boxOf(this)
    return new DOMRect(box.left, 0, box.width, 0)
  })
}
