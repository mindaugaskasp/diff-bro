import { cleanTag } from '../../Domain/Tag/cleanTag'
import { nextColor } from '../../Domain/Tag/nextColor'
import { nextRank } from '../../Domain/Tag/nextRank'
import { TAG_PALETTE } from '../../Domain/Tag/tagPalette'
import type { SnippetSelf } from '../Library/SnippetStore'

function bundledColor(meta: unknown): string | null {
  const color: unknown = Reflect.get(Object(meta), 'color')
  return typeof color === 'string' && TAG_PALETTE.includes(color) ? color : null
}

function bundledTags(bundle: unknown): [string, unknown][] {
  const tags: unknown = Reflect.get(Object(bundle), 'tags')
  return typeof tags === 'object' && tags !== null ? Object.entries(tags) : []
}

// A bundle's colours are honoured only for tags this library does not know:
// a restore never repaints a tag.
export function keepBundleTags(self: SnippetSelf, bundle: unknown): void {
  for (const [name, meta] of bundledTags(bundle)) {
    const tag = cleanTag(name)
    if (tag === '' || self.tags[tag]) continue
    const color = bundledColor(meta) ?? nextColor(self.tags)
    Object.assign(self.tags, { [tag]: { color, rank: nextRank(self.tags) } })
  }
}
