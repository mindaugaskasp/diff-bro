import { TAG_PALETTE } from './tagPalette'

const cycledColor = (turn: number): string =>
  TAG_PALETTE.reduce((chosen, color, index) => (index === turn ? color : chosen), TAG_PALETTE[0])

// The first colour no tag has yet; once all are taken, the palette cycles by
// how many tags there are.
export function nextColor(
  registry: Readonly<Record<string, { readonly color?: unknown }>>
): string {
  const kept = Object.values(registry)
  const used = new Set(kept.map((tag) => tag.color))
  const free = TAG_PALETTE.find((color) => !used.has(color))
  return free ?? cycledColor(kept.length % TAG_PALETTE.length)
}
