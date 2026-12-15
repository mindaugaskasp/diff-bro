// The two widths differ by fractions on a fresh layout, which showed the
// arrows on a strip with nothing to scroll.
const SLACK = 1

const widthOf = (strip: unknown, name: string): number => {
  const stated: unknown = typeof strip === 'object' && strip !== null ? Reflect.get(strip, name) : 0
  return typeof stated === 'number' ? stated : 0
}

// Whether a strip has more tabs than it shows.
export function isOverflowing(strip: unknown): boolean {
  return widthOf(strip, 'scrollWidth') - widthOf(strip, 'clientWidth') > SLACK
}
