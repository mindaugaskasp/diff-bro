<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { useTagScopeSearch } from './useTagScopeSearch'

// The sidebar's one search box, with the tag scopes its # lists.
const props = withDefaults(
  defineProps<{
    placeholder: string
    modelValue?: string
    // The tags the list carries, for the # scope.
    tags?: readonly string[]
    scope?: string
    // How many of the list's items sit under each scope, and a tag's colour.
    counts?: ReadonlyMap<string, number>
    colorOf?: (path: string) => string | null
  }>(),
  { modelValue: '', tags: () => [], scope: '', counts: () => new Map(), colorOf: () => null }
)
const emit = defineEmits<{
  'update:modelValue': [query: string]
  'update:scope': [scope: string]
}>()

const box = ref<HTMLInputElement | null>(null)
defineExpose({
  focus: (): void => {
    box.value?.focus()
  }
})

const query = computed({
  get: () => props.modelValue,
  set: (typed: string) => {
    emit('update:modelValue', typed)
  }
})
const scope = computed({
  get: () => props.scope,
  set: (path: string) => {
    emit('update:scope', path)
  }
})
const { options, cursor, pick, startHash, openList, closeList, onKeydown } = useTagScopeSearch({
  query,
  scope,
  tags: () => props.tags
})

function hash(): void {
  startHash()
  box.value?.focus()
}
</script>

<template>
  <div class="usb-top">
    <div class="field-search" data-tour="search">
      <AppIcon name="search" />
      <span v-if="scope" class="scope-chip">
        <span class="scope-text">{{ scope }}</span>
        <button
          type="button"
          :aria-label="$t('sidebarSearch.clearScope', { tag: scope })"
          @click="scope = ''"
        >
          <AppIcon name="x" />
        </button>
      </span>
      <input
        ref="box"
        v-model="query"
        type="search"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="options.length > 0"
        :placeholder="placeholder"
        spellcheck="false"
        @focus="openList"
        @click="openList"
        @blur="closeList"
        @keydown="onKeydown"
      />
      <button
        v-if="modelValue"
        :data-tip="$t('sidebarSearch.clearTheSearchBox')"
        :aria-label="$t('sidebarSearch.clearSearch')"
        @click="query = ''"
      >
        <AppIcon name="x" />
      </button>
      <button
        v-else-if="tags.length && !scope"
        class="hash-btn"
        :data-tip="$t('sidebarSearch.scopeTip')"
        :aria-label="$t('sidebarSearch.scope')"
        @click="hash"
      >
        <AppIcon name="hash" />
      </button>
    </div>
    <ul v-if="options.length" class="scope-list" role="listbox">
      <li
        v-for="(path, index) in options"
        :key="path"
        role="option"
        :aria-selected="index === cursor"
        :class="{ on: index === cursor }"
        @mousedown.prevent="pick(path)"
      >
        <span class="tag-word" :style="{ '--tc': colorOf(path) ?? undefined }">
          <span class="tw-dot"></span>
          <span class="tw-label">{{ path }}</span>
        </span>
        <span class="scope-count">{{ counts.get(path) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped src="./Styles/SidebarSearch.css"></style>
