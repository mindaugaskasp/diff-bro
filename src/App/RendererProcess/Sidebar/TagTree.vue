<script setup lang="ts" generic="TEntry extends TagEntry">
import { computed, toRef } from 'vue'
import { buildTagTree, foldedSections } from '../../../Modules/Snippets/renderer'
import type { TagManaging } from '../../../Shared/Ui/Sidebar/TagManaging'
import type { TagNode } from '../../../Shared/Ui/Sidebar/TagNode'
import TagSection from '../../../Shared/Ui/Sidebar/TagSection.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTagSections } from './useTagSections'
import type { TagEntry } from '../../../Shared/Ui/Sidebar/TagEntry'

// Snippets or diffs as sections by tag (#121): Favourites, the tag tree, then
// Untagged. Rows come from the panel that owns them, through the row slot.
const props = withDefaults(
  defineProps<{
    items: readonly TEntry[]
    panel: 'snippets' | 'diffs'
    isSearching?: boolean
    // The # scope: only its branch shows.
    scope?: string
    colorOf?: (path: string) => string | null | undefined
    // Which of an entry's tags place it in the tree.
    tagsOf?: (entry: TEntry) => readonly string[]
  }>(),
  {
    isSearching: false,
    scope: '',
    colorOf: () => '',
    tagsOf: (entry: TEntry) => entry.tags ?? []
  }
)
defineEmits<{ manage: [managing: TagManaging] }>()
defineSlots<{ row: (scope: { ['item']: TEntry; section: string }) => unknown }>()

const settings = useSettingsStore()
const sections = useTagSections(props.panel, toRef(props, 'isSearching'))
const tree = computed(() =>
  buildTagTree(props.items, {
    within: props.scope,
    isNested: settings.nestMultiTag,
    tagsOf: props.tagsOf
  })
)
const sectionsShown = computed(() => foldedSections(tree.value.sections))
const special = (...[path, labelKey, entries]: [string, string, TEntry[]]): TagNode<TEntry> => ({
  path,
  label: t(labelKey),
  items: entries,
  count: entries.length,
  children: []
})
const favorites = computed(() => special('★', 'tagTree.favorites', tree.value.favorites))
const untagged = computed(() => special('∅', 'tagTree.untagged', tree.value.untagged))
// A branch takes one colour: its top tag's, else the first tag under it with one.
interface Branch {
  readonly path: string
  readonly children: readonly Branch[]
}
function branchColor(node: Branch): string {
  const own = props.colorOf(node.path)
  if (own) return own
  for (const child of node.children) {
    const found = branchColor(child)
    if (found) return found
  }
  return ''
}
</script>

<template>
  <ul class="tag-tree">
    <TagSection v-if="favorites.count" :node="favorites" :sections="sections" is-starred>
      <template #row="slotProps"><slot name="row" v-bind="slotProps" /></template>
    </TagSection>
    <TagSection
      v-for="node in sectionsShown"
      :key="node.path"
      :node="node"
      :sections="sections"
      :inherited="branchColor(node.foldedFrom ?? node)"
      @manage="$emit('manage', $event)"
    >
      <template #row="slotProps"><slot name="row" v-bind="slotProps" /></template>
    </TagSection>
    <TagSection v-if="untagged.count" :node="untagged" :sections="sections" is-untagged>
      <template #row="slotProps"><slot name="row" v-bind="slotProps" /></template>
    </TagSection>
  </ul>
</template>

<style scoped src="./Styles/TagTree.css"></style>
