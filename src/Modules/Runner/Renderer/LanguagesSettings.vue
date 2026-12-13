<script setup lang="ts">
import { onMounted } from 'vue'
import { LANGUAGE_ROWS } from '../Domain/Language/languageRows'
import LanguageRow from './LanguageRow.vue'
import type { RunnerStore } from './RunnerStore'

const props = defineProps<{ store: RunnerStore }>()

onMounted(() => props.store.load())
</script>

<template>
  <section class="languages">
    <h4>{{ $t('runner.settings.languages') }}</h4>
    <p class="dialog-note">{{ $t('runner.settings.intro') }}</p>
    <LanguageRow
      v-for="language in LANGUAGE_ROWS"
      :key="language"
      :store="store"
      :language="language"
    />
  </section>
</template>

<style scoped src="./Styles/LanguagesSettings.css"></style>
