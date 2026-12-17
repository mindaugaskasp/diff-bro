<script setup lang="ts">
import { useTemplateRef } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { SnippetStore } from '../Library/SnippetStore'
import { useTagFit } from './useTagFit'

const props = withDefaults(
  defineProps<{
    store: SnippetStore
    // What the item is, on a surface that lists several kinds.
    leadKey?: string
    kindKey: string
    // One more fact about the row, said after its kind.
    note?: string
    vars?: readonly string[]
    tags?: readonly string[]
  }>(),
  { leadKey: '', note: '', vars: () => [], tags: () => [] }
)

const { shown, more } = useTagFit({
  meta: useTemplateRef<HTMLElement>('meta'),
  tags: () => props.tags,
  signature: () =>
    [props.leadKey, props.kindKey, props.note, props.vars.length, ...props.tags].join('\n')
})
</script>

<template>
  <span ref="meta" class="row-2-meta row-meta">
    <span class="row-kind"
      ><template v-if="leadKey">{{ $t(leadKey) }} · </template>{{ $t(kindKey)
      }}<template v-if="note"> · {{ note }}</template></span
    >
    <slot />
    <span
      v-if="vars.length"
      class="varchip"
      :data-tip="
        $t('snippetRow.placeholderTip', vars.length, {
          named: { n: vars.length, list: vars.join(', ') }
        })
      "
    >
      <AppIcon name="braces" />{{ vars.length }}
    </span>
    <span
      v-for="tag in shown"
      :key="tag"
      class="tag-word"
      :style="{ '--tc': store.colorOf(tag) ?? undefined }"
    >
      <span class="tw-dot"></span>
      <span class="tw-label">{{ tag }}</span>
    </span>
    <span v-if="more > 0" class="tw-more">+{{ more }}</span>
    <span v-if="tags.length" class="tw-size" :data-more="`+${tags.length}`"></span>
  </span>
</template>

<style scoped src="./Styles/RowMeta.css"></style>
