// The mode a diagram is really drawn in. Left to itself it pairs with the
// app's ground, so that its text never blends into the canvas; light and
// dark override that.
export function effectiveDiagramMode(isDarkApp: boolean, pref?: unknown): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref
  return isDarkApp ? 'dark' : 'light'
}
