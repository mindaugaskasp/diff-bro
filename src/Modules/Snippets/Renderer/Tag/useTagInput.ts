import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { cleanTag } from '../../Domain/Tag/cleanTag'
import { isTagTooDeep } from '../../Domain/Tag/isTagTooDeep'
import { MAX_TAG_DEPTH } from '../../Domain/Tag/maxTagDepth'
import { MAX_TAGS } from '../../Domain/Tag/maxTags'
import { tagPath } from '../../Domain/Tag/tagPath'
import type { SnippetStore } from '../Library/SnippetStore'
import { useTentativeColors } from './useTentativeColors'

const MAX_SUGGESTIONS = 8
const COMMIT_KEYS = ['Enter', ' ', ',']

export interface TagField {
  readonly tags: Ref<string[]>
  readonly input: Ref<string>
  // The deepest a refused path could go, while a fourth level is refused.
  readonly tooDeep: Ref<string>
  // Set by the view that draws the box.
  inputEl: Ref<HTMLElement | null>
  readonly canAddMore: ComputedRef<boolean>
  // Tags in use that are not applied and hold what is typed, recent first.
  readonly suggestions: ComputedRef<string[]>
  readonly tagsWithTyped: ComputedRef<string[]>
  readonly colorFor: (tag: string) => string
  readonly add: (raw: string) => void
  readonly remove: (tag: string) => void
  readonly onKey: (pressed: Pick<KeyboardEvent, 'key' | 'preventDefault'>) => void
  readonly onBlur: () => void
  // The colours to keep on a save: only for tags the registry does not know.
  readonly newColors: () => Record<string, string>
}

// The path a tag nested too deep could be cut to, or '' for one that fits.
const deepestFor = (tag: string): string =>
  tag !== '' && isTagTooDeep(tag) ? tagPath(tag).slice(0, MAX_TAG_DEPTH).join('/') : ''

function suggestedTags(
  ...[store, applied, typed]: [SnippetStore, readonly string[], string]
): string[] {
  const needle = typed.trim().toLowerCase()
  const names = store.tagList().map((tag) => tag.name)
  return names
    .filter((name) => !applied.includes(name) && name.includes(needle))
    .slice(0, MAX_SUGGESTIONS)
}

// The tags as they would be with what is typed, without adding it.
const withTyped = (tags: readonly string[], typed: string): string[] =>
  [...new Set([...tags, cleanTag(typed)])].filter((tag) => tag !== '')

type Typing = Pick<TagField, 'tags' | 'input' | 'tooDeep' | 'add' | 'colorFor' | 'newColors'>

function useTyping(store: SnippetStore, initial: readonly string[]): Typing {
  const tags = ref<string[]>([...initial])
  const input = ref('')
  const tooDeep = ref('')
  const colors = useTentativeColors(store)
  watch(input, () => {
    tooDeep.value = ''
  })
  const add = (raw: string): void => {
    const tag = cleanTag(raw)
    if (tags.value.length >= MAX_TAGS) return
    tooDeep.value = deepestFor(tag)
    if (tooDeep.value !== '') return
    input.value = ''
    if (tag === '' || tags.value.includes(tag)) return
    colors.hold(tag)
    tags.value.push(tag)
  }
  const newColors = (): Record<string, string> => colors.heldFor(tags.value)
  return { tags, input, tooDeep, add, colorFor: colors.colorFor, newColors }
}

// The tag chips field of the snippet editor. Past `visibleTags`, the last
// tag is out of sight, so Backspace leaves it alone.
export function useTagInput(
  ...[store, initial = [], visibleTags = Infinity]: [SnippetStore, (readonly string[])?, number?]
): TagField {
  const typing = useTyping(store, initial)
  const { tags, input, add } = typing
  const commitTyped = (): void => {
    if (input.value.trim() !== '') add(input.value)
  }
  return {
    ...typing,
    inputEl: ref(null),
    canAddMore: computed(() => tags.value.length < MAX_TAGS),
    suggestions: computed(() => suggestedTags(store, tags.value, input.value)),
    tagsWithTyped: computed(() => withTyped(tags.value, input.value)),
    remove: (tag): void => {
      tags.value = tags.value.filter((kept) => kept !== tag)
    },
    // Space and a comma commit like Enter, so no tag stays behind as text.
    onKey: (pressed): void => {
      const isLastShown = tags.value.length <= visibleTags
      if (COMMIT_KEYS.includes(pressed.key)) {
        pressed.preventDefault()
        commitTyped()
      } else if (pressed.key === 'Backspace' && input.value === '' && isLastShown) tags.value.pop()
    },
    // Leaving the field commits what was typed and does not drop it.
    onBlur: commitTyped
  }
}
