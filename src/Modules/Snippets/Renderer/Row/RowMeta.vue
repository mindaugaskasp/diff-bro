<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { TAGS_BEFORE_MORE } from '../../Domain/Tag/tagsBeforeMore'
import type { SnippetStore } from '../Library/SnippetStore'

withDefaults(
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
</script>

<template>
  <span class="row-2-meta row-meta">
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
      v-for="tag in tags.slice(0, TAGS_BEFORE_MORE)"
      :key="tag"
      class="tag-word"
      :style="{ '--tc': store.colorOf(tag) ?? undefined }"
    >
      <span class="tw-dot"></span>
      <span class="tw-label">{{ tag }}</span>
    </span>
    <span v-if="tags.length > TAGS_BEFORE_MORE" class="tw-more"
      >+{{ tags.length - TAGS_BEFORE_MORE }}</span
    >
  </span>
</template>

<style scoped src="./Styles/RowMeta.css"></style>
