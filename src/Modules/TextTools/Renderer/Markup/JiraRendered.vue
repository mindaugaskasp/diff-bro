<script setup lang="ts">
// A block tree as real elements. All text is interpolated (hard rule 8).
import { type StyleValue, computed } from 'vue'
import type { Block } from '../../Domain/Markup/Block'
import { orderedStart } from '../../Domain/Markup/orderedStart'
import { parseJira } from '../../Domain/Markup/parseJira'
import JiraInline from './JiraInline.vue'
import JiraTable from './JiraTable.vue'

const props = withDefaults(
  defineProps<{
    content?: string | null
    blocks?: readonly Block[] | null
    // A task box is inert in a preview and can be ticked inside RenderedEditor.
    isTickable?: boolean
  }>(),
  { content: null, blocks: null, isTickable: false }
)

const INDENT_PX = 16

const tree = computed(() => props.blocks ?? parseJira(props.content ?? ''))
const isEmpty = computed(() => props.content !== null && tree.value.length === 0)
const indent = (depth: number): StyleValue | undefined =>
  depth > 1 ? { marginInlineStart: `${String((depth - 1) * INDENT_PX)}px` } : undefined
</script>

<template>
  <div class="jira-rendered">
    <p v-if="isEmpty" class="ji-empty">{{ $t('jiraRendered.nothingToPreviewYetSwitch') }}</p>
    <template v-for="(b, i) in tree" :key="i">
      <component :is="`h${b.level}`" v-if="b.type === 'heading'" class="ji-h">
        <JiraInline :nodes="b.inlines" />
      </component>
      <ol
        v-else-if="b.type === 'list' && b.isOrdered"
        class="ji-list"
        :start="orderedStart(tree, i)"
      >
        <li v-for="(it, k) in b.items" :key="k" :style="indent(it.depth)" :data-depth="it.depth">
          <JiraInline :nodes="it.inlines" />
        </li>
      </ol>
      <ul v-else-if="b.type === 'list'" class="ji-list" :class="{ 'ji-tasks': b.items[0]?.isTask }">
        <li
          v-for="(it, k) in b.items"
          :key="k"
          :style="indent(it.depth)"
          :data-depth="it.depth"
          :class="{ 'ji-task': it.isTask }"
        >
          <input
            v-if="it.isTask"
            type="checkbox"
            :checked="it.isChecked"
            :disabled="!isTickable"
            :tabindex="isTickable ? 0 : -1"
          />
          <JiraInline :nodes="it.inlines" />
        </li>
      </ul>
      <JiraTable v-else-if="b.type === 'table'" :block="b" />
      <blockquote v-else-if="b.type === 'quote'" class="ji-quote">
        <JiraRendered :blocks="b.children" :is-tickable="isTickable" />
      </blockquote>
      <pre v-else-if="b.type === 'code'" class="ji-code">{{ b.code }}</pre>
      <p v-else class="ji-p">
        <template v-for="(ln, j) in b.lines" :key="j"
          ><br v-if="j" /><JiraInline :nodes="ln"
        /></template>
      </p>
    </template>
  </div>
</template>

<style scoped src="./Styles/JiraRendered.css"></style>
