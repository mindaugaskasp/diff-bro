const track = (fraction: number): string => `${fraction.toFixed(4)}fr`

// The row's template. Five tracks and not three: the two grips are children
// of the grid as much as the panes are.
export function gridColumns(ours: number, merged: number): string {
  return `${track(ours)} 0 ${track(merged)} 0 ${track(1 - ours - merged)}`
}
