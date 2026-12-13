<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'

// The tip names the key, so reaching for the mouse teaches the shortcut.
defineProps<{ newKey: string }>()
const query = defineModel<string>('query', { required: true })
defineEmits<{ keydown: [pressed: KeyboardEvent]; add: [] }>()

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
  <div class="ql-search band drag-band">
    <AppIcon name="search" class="ql-search-ico" />
    <input
      ref="input"
      v-model="query"
      class="ql-input"
      type="text"
      :placeholder="$t('quickLookSearch.searchSnippetsTools')"
      autocomplete="off"
      spellcheck="false"
      @keydown="$emit('keydown', $event)"
    />
    <button
      class="btn btn-icon ql-add"
      :data-tip="$t('quickLookSearch.captureANewSnippet', { key: newKey })"
      :aria-label="$t('quickLookSearch.newSnippet')"
      @click="$emit('add')"
    >
      <AppIcon name="plus" />
    </button>
  </div>
</template>

<style scoped src="../Styles/LauncherSearch.css"></style>
