<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { MAX_TAGS } from '../../Domain/Tag/maxTags'
import { TAGS_BEFORE_MORE } from '../../Domain/Tag/tagsBeforeMore'
import type { SnippetStore } from '../Library/SnippetStore'
import TagGlyph from './TagGlyph.vue'
import TagOverflowPopover from './TagOverflowPopover.vue'
import { useTagInput } from './useTagInput'

// The tags in the document's head: a few, then a plain +N.
const props = withDefaults(
  defineProps<{ store: SnippetStore; initial?: readonly string[]; isReadOnly?: boolean }>(),
  { initial: () => [], isReadOnly: false }
)
const emit = defineEmits<{ requestEdit: []; change: [tags: string[]] }>()

const tagInput = useTagInput(props.store, props.initial, TAGS_BEFORE_MORE)
const field = reactive(tagInput)
const isFocused = ref(false)
const hidden = computed(() => Math.max(0, field.tags.length - TAGS_BEFORE_MORE))

watch(
  () => field.tagsWithTyped,
  (next) => {
    emit('change', next)
  }
)

function keepInput(element: unknown): void {
  field.inputEl = element instanceof HTMLElement ? element : null
}
function onBlur(): void {
  isFocused.value = false
  field.onBlur()
}

defineExpose({
  ...tagInput,
  focus: (): void => {
    field.inputEl?.focus()
  }
})
</script>

<template>
  <div class="tag-row">
    <span
      v-for="tag in field.tags.slice(0, TAGS_BEFORE_MORE)"
      :key="tag"
      class="tag-word etag"
      :style="{ '--tc': field.colorFor(tag) }"
    >
      <span class="tw-dot"></span><span class="tw-label" :data-tip="tag">{{ tag }}</span>
      <button
        v-if="!isReadOnly"
        type="button"
        class="x"
        :data-tip="$t('tagChipsField.removeTip', { tag })"
        :aria-label="$t('tagChipsField.removeTagLabel', { tag })"
        @click.stop="field.remove(tag)"
      >
        <AppIcon name="x" />
      </button>
    </span>
    <TagOverflowPopover
      v-if="hidden"
      :tags="field.tags"
      :hidden="hidden"
      :color-for="field.colorFor"
      :is-read-only="isReadOnly"
      @remove="field.remove"
    />
    <button v-if="isReadOnly" type="button" class="add-pill" @click="emit('requestEdit')">
      <AppIcon name="plus" /> {{ $t('tagChipsField.addTag') }}
    </button>
    <span v-else class="add-pill input-pill" :class="{ focused: isFocused }">
      <input
        :ref="keepInput"
        v-model="field.input"
        class="taginput"
        :placeholder="field.canAddMore ? $t('tagChipsField.addPlaceholder') : ''"
        :readonly="!field.canAddMore"
        :aria-label="$t('tagChipsField.addTag')"
        spellcheck="false"
        @focus="isFocused = true"
        @keydown="field.onKey"
        @blur="onBlur"
      />
      <div
        v-if="isFocused"
        class="tag-pop"
        role="listbox"
        :aria-label="$t('tagChipsField.suggestions')"
      >
        <span class="cap" :class="{ full: !field.canAddMore }">
          {{ $t('tagChipsField.usedOf', { used: field.tags.length, max: MAX_TAGS })
          }}{{ field.canAddMore ? '' : $t('tagChipsField.removeOneFirst') }}
        </span>
        <span v-if="field.tooDeep" class="too-deep" role="alert">{{
          $t('tagChipsField.tooDeep', { path: field.tooDeep })
        }}</span>
        <div v-if="field.suggestions.length && field.canAddMore" class="suggest">
          <button
            v-for="suggested in field.suggestions"
            :key="suggested"
            type="button"
            role="option"
            class="tag-chip sugg"
            :style="{ '--tc': store.colorOf(suggested) ?? undefined }"
            @mousedown.prevent
            @click="field.add(suggested)"
          >
            <TagGlyph :color="store.colorOf(suggested)" />{{ suggested }}
          </button>
        </div>
      </div>
    </span>
  </div>
</template>

<style scoped src="./Styles/TagChipsField.css"></style>
<style scoped src="./Styles/TagChipRow.css"></style>
