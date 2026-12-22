import { cleanTag } from '../../Domain/Tag/cleanTag'
import { MAX_TAGS } from '../../Domain/Tag/maxTags'
import { nextColor } from '../../Domain/Tag/nextColor'
import { nextRank } from '../../Domain/Tag/nextRank'
import { TAG_PALETTE } from '../../Domain/Tag/tagPalette'
import type { SnippetSelf, TagActions } from '../Library/SnippetStore'
import type { SnippetStorePorts } from '../Library/SnippetStorePorts'

type Registering = Pick<TagActions, 'registerTags' | 'touchTag' | 'recolorTag'>
type Changing = Pick<TagActions, 'renameTag' | 'deleteTag'>

// A colour the caller picked, when it is one of the palette's.
function pickedColor(colors: object | undefined, name: string): string | null {
  const picked: unknown = Reflect.get(colors ?? {}, name)
  return typeof picked === 'string' && TAG_PALETTE.includes(picked) ? picked : null
}

function registering(): Registering & ThisType<SnippetSelf> {
  return {
    registerTags(names, colors): string[] {
      const cleaned = (names ?? []).map(cleanTag).filter((name) => name !== '')
      const applied = [...new Set(cleaned)].slice(0, MAX_TAGS)
      for (const name of applied) {
        const color = this.tags[name]?.color ?? pickedColor(colors, name) ?? nextColor(this.tags)
        this.tags[name] = { color, rank: nextRank(this.tags) }
      }
      return applied
    },
    touchTag(name): void {
      const tag = this.tags[cleanTag(name)]
      if (!tag) return
      tag.rank = nextRank(this.tags)
      this.persist()
    },
    recolorTag(name, color): void {
      const tag = this.tags[cleanTag(name)]
      if (!tag || !TAG_PALETTE.includes(color)) return
      tag.color = color
      this.persist()
    }
  }
}

// A snippet's tags with one renamed: never doubled, never past the cap.
function renamedTags(tags: readonly string[], from: string, into: string): string[] {
  if (!tags.includes(from)) return [...tags]
  const rest = tags.filter((tag) => tag !== from)
  return rest.includes(into) || rest.length >= MAX_TAGS ? rest : [...rest, into]
}

function changing({ desk }: SnippetStorePorts): Changing & ThisType<SnippetSelf> {
  return {
    renameTag(from, into): void {
      const [old, fresh] = [cleanTag(from), cleanTag(into)]
      const kept = this.tags[old]
      if (!kept || fresh === '' || old === fresh) return
      this.tags[fresh] ??= { color: kept.color, rank: nextRank(this.tags) }
      Reflect.deleteProperty(this.tags, old)
      for (const entry of this.entries) entry.tags = renamedTags(entry.tags, old, fresh)
      this.persist()
    },
    // Saved diffs draw from this registry too, so both sides are swept: a
    // tag left on a saved diff would be one whose colour nothing knows.
    deleteTag(name, shouldDeleteEntries = false): void {
      const tag = cleanTag(name)
      if (!this.tags[tag]) return
      Reflect.deleteProperty(this.tags, tag)
      if (shouldDeleteEntries) {
        this.entries = this.entries.filter((entry) => !entry.tags.includes(tag))
        desk.savedDiffs.removeTagged(tag)
      }
      for (const entry of this.entries) entry.tags = entry.tags.filter((kept) => kept !== tag)
      desk.savedDiffs.dropTag(tag)
      desk.forgetSidebarTag(tag)
      this.persist()
    }
  }
}

export function tagActions(ports: SnippetStorePorts): TagActions & ThisType<SnippetSelf> {
  return { ...registering(), ...changing(ports) }
}
