<script setup lang="ts" generic="TEntry extends TagEntry">
// One tag section of the tree, and everything nested under it (#121).
import { computed } from 'vue'
import AppIcon from '../Icons/AppIcon.vue'
import type { TagEntry, TagNode } from './TagNode'

defineOptions({ name: 'TagSection' })
const props = withDefaults(
  defineProps<{
    node: TagNode<TEntry>
    depth?: number
    sections: { isOpen: (path: string) => boolean; toggle: (path: string) => void }
    // The branch's colour, set once at its top.
    inherited?: string
    isStarred?: boolean
  }>(),
  { depth: 0, inherited: '', isStarred: false }
)
defineEmits<{ manage: [path: string] }>()
defineSlots<{ row: (scope: { ['item']: TEntry; section: string }) => unknown }>()

const isOpen = computed(() => props.sections.isOpen(props.node.path))
const children = computed(() => props.node.children ?? [])
</script>

<template>
  <li class="tag-section">
    <button
      type="button"
      class="ts-head band"
      :style="{ '--depth': depth }"
      :aria-expanded="isOpen"
      :data-path="node.path"
      @click="sections.toggle(node.path)"
      @contextmenu.prevent="isStarred || $emit('manage', node.path)"
    >
      <AppIcon :name="isOpen ? 'chevron-down' : 'chevron-right'" class="ts-chev" />
      <AppIcon v-if="isStarred" name="star-filled" class="ts-star" />
      <span v-else-if="inherited" class="ts-dot" :style="{ background: inherited }" />
      <span class="ts-label">{{ node.label }}</span>
      <span class="ts-count">{{ node.count }}</span>
    </button>
    <template v-if="isOpen">
      <ul v-if="node.items.length" class="ts-rows" :style="{ '--depth': depth + 1 }">
        <template v-for="entry in node.items" :key="entry.id">
          <slot name="row" :item="entry" :section="node.path" />
        </template>
      </ul>
      <ul v-if="children.length" class="ts-children">
        <TagSection
          v-for="child in children"
          :key="child.path"
          :node="child"
          :depth="depth + 1"
          :sections="sections"
          :inherited="inherited"
          @manage="$emit('manage', $event)"
        >
          <template #row="slotProps"><slot name="row" v-bind="slotProps" /></template>
        </TagSection>
      </ul>
    </template>
  </li>
</template>

<style scoped src="./Styles/TagSection.css"></style>
