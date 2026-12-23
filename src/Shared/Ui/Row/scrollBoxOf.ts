const SCROLLING = new Set(['auto', 'scroll'])

// The nearest box around an element that scrolls up and down.
export function scrollBoxOf(element: Element): Element | null {
  for (let box = element.parentElement; box; box = box.parentElement)
    if (SCROLLING.has(getComputedStyle(box).overflowY)) return box
  return null
}
