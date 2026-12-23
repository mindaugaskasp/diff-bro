<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { comboboxLinks } from '../../../../Shared/Ui/Search/comboboxLinks'
import { LAUNCHER_ROWS_ID } from '../launcherRowsId'

// The tip names the key, so reaching for the mouse teaches the shortcut.
const props = withDefaults(
  defineProps<{
    newKey: string
    shelf?: 'hidden' | 'shown' | null
    canAdd?: boolean
    // The result the keys are on, or null while none is drawn.
    activeRow?: number | null
  }>(),
  { shelf: null, canAdd: true, activeRow: null }
)
const links = computed(() => comboboxLinks(LAUNCHER_ROWS_ID, props.activeRow))
const query = defineModel<string>('query', { required: true })
defineEmits<{ keydown: [pressed: KeyboardEvent]; add: []; shelf: [] }>()

const input = ref<HTMLInputElement | null>(null)
defineExpose({
  focus: (): void => {
    input.value?.focus()
    input.value?.select()
  },
  reclaim: (): void => {
    input.value?.focus()
  }
})
</script>

<template>
  <div class="ql-search band drag-band" :class="{ bare: shelf === 'hidden' }">
    <AppIcon name="search" class="ql-search-ico" />
    <input
      ref="input"
      v-model="query"
      class="ql-input field-bare"
      type="text"
      :placeholder="$t('quickLookSearch.searchSnippetsTools')"
      :aria-label="$t('quickLookSearch.searchSnippetsTools')"
      autocomplete="off"
      spellcheck="false"
      v-bind="links"
      @keydown="$emit('keydown', $event)"
    />
    <button
      v-if="canAdd"
      class="btn btn-icon ql-add"
      :data-tip="$t('quickLookSearch.captureANewSnippet', { key: newKey })"
      :aria-label="$t('quickLookSearch.newSnippet')"
      @click="$emit('add')"
    >
      <AppIcon name="plus" />
    </button>
    <button
      v-if="shelf !== null"
      class="btn btn-icon ql-shelf"
      :data-tip="
        shelf === 'hidden' ? $t('quickLookSearch.showLibrary') : $t('quickLookSearch.hideLibrary')
      "
      :aria-label="
        shelf === 'hidden' ? $t('quickLookSearch.showLibrary') : $t('quickLookSearch.hideLibrary')
      "
      :aria-expanded="shelf === 'shown'"
      @click="$emit('shelf')"
    >
      <AppIcon :name="shelf === 'hidden' ? 'chevron-down' : 'chevron-up'" />
    </button>
  </div>
</template>

<style scoped src="../Styles/LauncherSearch.css"></style>
