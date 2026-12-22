<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { useFold } from '../ToolPanel/useFold'

const props = withDefaults(
  defineProps<{ tree: unknown; name?: string | number | null; depth?: number }>(),
  { name: null, depth: 0 }
)

const OPEN_DEPTH = 2
const LONGEST_TEXT = 80
const STEP_PX = 14
const GUTTER_PX = 8

type Entry = readonly [string | number, unknown]

function entriesOf(container: object): Entry[] {
  if (Array.isArray(container)) {
    return container.map((child: unknown, index): Entry => [index, child])
  }
  return Object.entries(container)
}

function kindOf(leaf: unknown): 'nul' | 'str' | 'num' | 'bool' {
  if (leaf === null) return 'nul'
  if (typeof leaf === 'string') return 'str'
  return typeof leaf === 'number' ? 'num' : 'bool'
}

function shownText(leaf: unknown): string {
  if (typeof leaf !== 'string') return String(leaf)
  return leaf.length > LONGEST_TEXT ? `"${leaf.slice(0, LONGEST_TEXT)}…"` : `"${leaf}"`
}

const container = computed(() =>
  typeof props.tree === 'object' && props.tree !== null ? props.tree : null
)
const isContainer = computed(() => container.value !== null)
const braces = computed(() => (Array.isArray(props.tree) ? '[]' : '{}'))
const { isOpen, rowAttrs, toggle, onKeydown } = useFold({
  isFoldable: () => isContainer.value,
  isOpen: props.depth < OPEN_DEPTH
})
const kind = computed(() => kindOf(props.tree))
const leafText = computed(() => shownText(props.tree))
const pad = computed(() => ({ paddingLeft: `${String(props.depth * STEP_PX + GUTTER_PX)}px` }))
</script>

<template>
  <div class="jt">
    <div
      class="jt-row"
      :class="{ clickable: isContainer }"
      :style="pad"
      v-bind="rowAttrs"
      @click="toggle"
      @keydown="onKeydown"
    >
      <span class="jt-tw">
        <AppIcon v-if="isContainer" :name="isOpen ? 'chevron-down' : 'chevron-right'" />
      </span>
      <span v-if="name !== null" class="jt-key">{{ name }}</span>
      <span v-if="name !== null" class="jt-colon">:</span>
      <span v-if="container" class="jt-punct">{{
        isOpen ? braces[0] : `${braces[0]}${entriesOf(container).length}${braces[1]}`
      }}</span>
      <span v-else class="jt-val" :class="kind" :title="typeof tree === 'string' ? tree : ''">{{
        leafText
      }}</span>
    </div>
    <template v-if="container && isOpen">
      <JsonTree
        v-for="[ck, cv] in entriesOf(container)"
        :key="ck"
        :tree="cv"
        :name="ck"
        :depth="depth + 1"
      />
      <div class="jt-close" :style="pad">
        <span class="jt-tw" />
        <span class="jt-punct">{{ braces[1] }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped src="./Styles/JsonTree.css"></style>
