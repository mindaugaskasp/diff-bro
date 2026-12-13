import { TAG_PALETTE } from './tagPalette'

const FIRST_COLOR = '#e9687e'

// The first colour no tag has yet; once all are taken, the palette cycles by
// how many tags there are.
export function nextColor(
  registry: Readonly<Record<string, { readonly color?: unknown }>>
): string {
  const kept = Object.values(registry)
  const used = new Set(kept.map((tag) => tag.color))
  const free = TAG_PALETTE.find((color) => !used.has(color))
  return free ?? TAG_PALETTE[kept.length % TAG_PALETTE.length] ?? FIRST_COLOR
}
