<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'

const props = withDefaults(
  defineProps<{ tree: unknown; name?: string | number | null; depth?: number }>(),
  { name: null, depth: 0 }
)

const OPEN_DEPTH = 2
const LONGEST_TEXT = 80
const STEP_PX = 14
const GUTTER_PX = 8

type Entry = readonly [string | number, unknown]

function entriesOf(tree: unknown): Entry[] {
  if (Array.isArray(tree)) return tree.map((child: unknown, index): Entry => [index, child])
  return typeof tree === 'object' && tree !== null ? Object.entries(tree) : []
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

const isContainer = computed(() => typeof props.tree === 'object' && props.tree !== null)
const entries = computed(() => entriesOf(props.tree))
const braces = computed(() => (Array.isArray(props.tree) ? '[]' : '{}'))
const isOpen = ref(props.depth < OPEN_DEPTH)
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
      @click="isContainer && (isOpen = !isOpen)"
    >
      <span class="jt-tw">
        <AppIcon v-if="isContainer" :name="isOpen ? 'chevron-down' : 'chevron-right'" />
      </span>
      <span v-if="name !== null" class="jt-key">{{ name }}</span>
      <span v-if="name !== null" class="jt-colon">:</span>
      <span v-if="isContainer" class="jt-punct">{{
        isOpen ? braces[0] : `${braces[0]}${entries.length}${braces[1]}`
      }}</span>
      <span v-else class="jt-val" :class="kind" :title="typeof tree === 'string' ? tree : ''">{{
        leafText
      }}</span>
    </div>
    <template v-if="isContainer && isOpen">
      <JsonTree v-for="[ck, cv] in entries" :key="ck" :tree="cv" :name="ck" :depth="depth + 1" />
      <div class="jt-close" :style="pad">
        <span class="jt-tw" />
        <span class="jt-punct">{{ braces[1] }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped src="./Styles/JsonTree.css"></style>
