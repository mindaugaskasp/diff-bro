<script setup lang="ts" generic="TEntry extends TagEntry">
// One tag section of the tree, and everything nested under it (#121).
import { computed, useTemplateRef } from 'vue'
import { presentOf } from '../../Kernel/presentOf'
import AppIcon from '../Icons/AppIcon.vue'
import type { TagManaging } from './TagManaging'
import type { TagNode } from './TagNode'
import type { TagEntry } from './TagEntry'

defineOptions({ name: 'TagSection' })
const props = withDefaults(
  defineProps<{
    node: TagNode<TEntry>
    depth?: number
    sections: { isOpen: (path: string) => boolean; toggle: (path: string) => void }
    // The branch's colour, set once at its top.
    inherited?: string
    isStarred?: boolean
    isUntagged?: boolean
  }>(),
  { depth: 0, inherited: '', isStarred: false, isUntagged: false }
)
const emit = defineEmits<{ manage: [managing: TagManaging] }>()
defineSlots<{ row: (scope: { ['item']: TEntry; section: string }) => unknown }>()

const isOpen = computed(() => props.sections.isOpen(props.node.path))
const children = computed(() => props.node.children ?? [])
const canManage = computed(() => !props.isStarred && !props.isUntagged)
const head = useTemplateRef<HTMLElement>('head')
const label = useTemplateRef<HTMLElement>('label')
const more = useTemplateRef<HTMLElement>('more')

// Opens under the header, from the left edge of what was pressed.
function manageFrom(opener: Element | null): void {
  if (!canManage.value) return
  const { top, bottom } = presentOf(head.value, 'the tag header').getBoundingClientRect()
  const { left } = presentOf(opener, 'what opens the tag').getBoundingClientRect()
  emit('manage', { path: props.node.path, anchor: { left, top, bottom } })
}
</script>

<template>
  <li class="tag-section">
    <button
      v-if="canManage"
      ref="more"
      type="button"
      class="row-btn ts-more"
      :aria-label="$t('tagManagePopover.manageTag')"
      :data-tip="$t('tagManagePopover.manageTag')"
      @click="manageFrom(more)"
    >
      <AppIcon name="more-horizontal" />
    </button>
    <button
      ref="head"
      type="button"
      class="ts-head band"
      :style="{ '--depth': depth }"
      :aria-expanded="isOpen"
      :data-path="node.path"
      @click="sections.toggle(node.path)"
      @contextmenu.prevent="manageFrom(label)"
    >
      <AppIcon :name="isOpen ? 'chevron-down' : 'chevron-right'" class="ts-chev" />
      <AppIcon v-if="isStarred" name="star-filled" class="ts-star" />
      <span v-else-if="inherited" class="ts-dot" :style="{ background: inherited }" />
      <span ref="label" class="ts-label">{{ node.label }}</span>
      <span class="ts-count">{{ node.count }}</span>
      <span class="ts-more-room"></span>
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
