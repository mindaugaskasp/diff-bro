const SAMPLE = '12px'
const FALLBACKS = ['monospace', 'serif']

// A face is installed where it moves the width of a sample off both
// fallbacks: a missing one is drawn in the fallback and measures as it.
export function isFontInstalled(family: string, measure: (css: string) => number): boolean {
  return FALLBACKS.every(
    (fallback) => measure(`${SAMPLE} "${family}", ${fallback}`) !== measure(`${SAMPLE} ${fallback}`)
  )
}
