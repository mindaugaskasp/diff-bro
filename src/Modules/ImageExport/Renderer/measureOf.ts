export interface Measure {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
  readonly bottom: number
}

const numberAt = (held: unknown, name: string): number => {
  const stated: unknown = typeof held === 'object' && held !== null ? Reflect.get(held, name) : 0
  return typeof stated === 'number' ? stated : 0
}

// Where a node is on screen, or null for what is no node on the page.
export function measureOf(node: unknown): Measure | null {
  if (typeof node !== 'object' || node === null) return null
  const measure: unknown = Reflect.get(node, 'getBoundingClientRect')
  if (typeof measure !== 'function') return null
  const box: unknown = Reflect.apply(measure, node, [])
  return {
    left: numberAt(box, 'left'),
    top: numberAt(box, 'top'),
    width: numberAt(box, 'width'),
    height: numberAt(box, 'height'),
    bottom: numberAt(box, 'bottom')
  }
}
