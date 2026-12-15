// A size at a zoom level, in whole pixels: the editor lays out on whole
// font sizes, and a fraction shimmers between rows.
export function zoomedPx(size: number, level: number): number {
  return Math.round(size * level)
}
