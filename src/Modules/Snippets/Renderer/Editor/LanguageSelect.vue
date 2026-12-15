<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { SNIPPET_LANGUAGES } from '../../Domain/Language/snippetLanguages'

// Picks a snippet's language. Auto carries what it resolved to, so the
// picker is the readout too.
const props = withDefaults(defineProps<{ label: string; resolved?: string }>(), {
  resolved: 'plaintext'
})
const chosen = defineModel<string>({ required: true })

const labelOf = (id: string): string =>
  t(SNIPPET_LANGUAGES.find((language) => language.id === id)?.labelKey ?? 'language.plaintext')
const options = computed(() =>
  SNIPPET_LANGUAGES.map(({ id, labelKey }) => ({
    id,
    label: id === 'auto' ? `${t(labelKey)} · ${labelOf(props.resolved)}` : t(labelKey)
  }))
)
</script>

<template>
  <select v-model="chosen" class="lang-select focus-ring" :aria-label="label">
    <option v-for="option in options" :key="option.id" :value="option.id">
      {{ option.label }}
    </option>
  </select>
</template>

<style scoped src="./Styles/LanguageSelect.css"></style>
