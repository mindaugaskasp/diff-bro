<script setup lang="ts">
import { reactive } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { MAX_TAGS } from '../../Domain/Tag/maxTags'
import type { SnippetStore } from '../Library/SnippetStore'
import TagGlyph from './TagGlyph.vue'
import { useTagInput } from './useTagInput'

// Tag chips with a typeahead, over a tag field the parent reads through the
// component's ref.
const props = withDefaults(
  defineProps<{ store: SnippetStore; initial?: readonly string[]; isReadOnly?: boolean }>(),
  { initial: () => [], isReadOnly: false }
)

const field = reactive(useTagInput(props.store, props.initial))
// The count is said once the cap is in sight.
const CAP_SHOWN_FROM = MAX_TAGS - 5

function keepInput(element: unknown): void {
  field.inputEl = element instanceof HTMLElement ? element : null
}

defineExpose(field)
</script>

<template>
  <div class="tag-section">
    <div class="field-label">{{ $t('tagChipsField.tags') }}</div>
    <div
      class="tagfield field-shell"
      :class="{ ro: isReadOnly }"
      @click="!isReadOnly && field.inputEl?.focus()"
    >
      <span
        v-for="tag in field.tags"
        :key="tag"
        class="tag-chip etag"
        :style="{ '--tc': field.colorFor(tag) }"
      >
        <TagGlyph :color="field.colorFor(tag)" />{{ tag }}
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
      <span v-if="isReadOnly && !field.tags.length" class="tag-empty">{{
        $t('tagChipsField.default')
      }}</span>
      <input
        v-if="!isReadOnly"
        :ref="keepInput"
        v-model="field.input"
        class="taginput field-bare"
        :placeholder="field.canAddMore ? $t('tagChipsField.addPlaceholder') : ''"
        :aria-label="$t('tagChipsField.addTag')"
        :disabled="!field.canAddMore"
        spellcheck="false"
        @keydown="field.onKey"
        @blur="field.onBlur"
      />
    </div>
    <div
      v-if="!isReadOnly && field.tags.length >= CAP_SHOWN_FROM"
      class="cap"
      :class="{ full: !field.canAddMore }"
    >
      {{ $t('tagChipsField.usedOf', { used: field.tags.length, max: MAX_TAGS })
      }}{{ field.canAddMore ? '' : $t('tagChipsField.removeOneFirst') }}
    </div>
    <p v-if="field.tooDeep" class="too-deep" role="alert">
      {{ $t('tagChipsField.tooDeep', { path: field.tooDeep }) }}
    </p>
    <div v-if="!isReadOnly && field.suggestions.length && field.canAddMore" class="suggest">
      <button
        v-for="suggested in field.suggestions"
        :key="suggested"
        type="button"
        class="sugg sugg-word"
        :style="{ '--tc': field.colorFor(suggested) }"
        @mousedown.prevent
        @click="field.add(suggested)"
      >
        <span class="tag-word">
          <span class="tw-dot"></span>
          <span class="tw-label">{{ suggested }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/TagChipsField.css"></style>
