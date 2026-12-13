import { TAG_PALETTE } from '../../Domain/Tag/tagPalette'
import type { TagRegistry } from '../../Domain/Tag/TagRegistry'

const FIRST_COLOR = '#e9687e'

// The next colour no tag has, counting the ones only held in the field.
export function tentativeColor(
  registry: Readonly<TagRegistry>,
  tentative: Readonly<Record<string, string>>
): string {
  const used = new Set([
    ...Object.values(registry).map((tag) => tag.color),
    ...Object.values(tentative)
  ])
  return TAG_PALETTE.find((color) => !used.has(color)) ?? TAG_PALETTE[0] ?? FIRST_COLOR
}
