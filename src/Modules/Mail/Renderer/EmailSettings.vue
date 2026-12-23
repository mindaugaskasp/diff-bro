<script setup lang="ts">
import { computed } from 'vue'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import type { EmailStore } from './EmailStore'

const props = defineProps<{ store: EmailStore }>()

const subject = computed({
  get: () => props.store.subjectTemplate,
  set: (typed: string) => {
    props.store.setSubjectTemplate(typed)
  }
})
const note = computed({
  get: () => props.store.noteTemplate,
  set: (typed: string) => {
    props.store.setNoteTemplate(typed)
  }
})
</script>

<template>
  <section class="email-settings">
    <h4>{{ $t('email.settings.title') }}</h4>
    <label class="field">
      <span class="field-label">{{ $t('email.settings.subject') }}</span>
      <input v-model="subject" type="text" spellcheck="false" />
    </label>
    <i18n-t keypath="email.settings.templateHint" tag="p" class="setting-note">
      <template #name><code>{name}</code></template>
      <template #expires><code>{expires}</code></template>
    </i18n-t>
    <label class="field">
      <span class="field-label">{{ $t('email.settings.note') }}</span>
      <textarea v-model="note" rows="2"></textarea>
    </label>
    <p class="setting-note">{{ $t('email.settings.noteHint') }}</p>

    <h4>{{ $t('email.settings.afterCreatingTheFile') }}</h4>
    <SettingToggle :is-checked="store.shouldRevealAfterCreate" @change="store.setRevealAfterCreate">
      {{ $t('email.settings.alsoShowTheSealedFile') }}
    </SettingToggle>

    <div class="actions">
      <button type="button" class="btn btn-sm" @click="store.resetTemplates()">
        {{ $t('email.settings.resetToDefaults') }}
      </button>
    </div>
  </section>
</template>

<style scoped src="./Styles/EmailSettings.css"></style>
