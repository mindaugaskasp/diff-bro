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
    // What the slot draws, as text: a change in it fits the tags again.
    added?: string
    vars?: readonly string[]
    tags?: readonly string[]
    // The row's width when its list measures it; without it the line watches itself.
    fitWidth?: number | undefined
  }>(),
  { leadKey: '', note: '', added: '', vars: () => [], tags: () => [], fitWidth: undefined }
)

const { shown, more } = useTagFit({
  meta: useTemplateRef<HTMLElement>('meta'),
  tags: () => props.tags,
  width: () => props.fitWidth,
  signature: () =>
    [props.leadKey, props.kindKey, props.note, props.added, props.vars.length, ...props.tags].join(
      '\n'
    )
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
