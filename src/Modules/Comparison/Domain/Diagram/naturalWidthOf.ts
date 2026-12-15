// A diagram cannot ask for an unbounded canvas: a broken or hostile
// viewBox would size an element in the hundreds of thousands of pixels.
const MAX_WIDTH = 20_000

// The width a drawing's viewBox asks for, or null where it says nothing
// usable. Mermaid takes the size off its drawing so that the stylesheet
// owns it, and the viewBox is the one record of how wide the layout wanted
// to be.
export function naturalWidthOf(viewBox: unknown): number | null {
  const parts = (typeof viewBox === 'string' ? viewBox : '').trim().split(/[\s,]+/u)
  const width = Number(parts[2])
  if (parts.length !== 4 || !Number.isFinite(width) || width <= 0) return null
  return Math.min(MAX_WIDTH, Math.round(width))
}
