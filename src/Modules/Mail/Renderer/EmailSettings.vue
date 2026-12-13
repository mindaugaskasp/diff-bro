<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import type { EmailStore } from './EmailStore'

const props = defineProps<{ store: EmailStore }>()

const typedIn = (typed: Event): string =>
  typed.target instanceof HTMLInputElement || typed.target instanceof HTMLTextAreaElement
    ? typed.target.value
    : ''
const onSubject = (typed: Event): void => {
  props.store.setSubjectTemplate(typedIn(typed))
}
const onNote = (typed: Event): void => {
  props.store.setNoteTemplate(typedIn(typed))
}
</script>

<template>
  <section class="email-settings">
    <h4>{{ $t('email.settings.newMessage') }}</h4>
    <label class="field">
      <span class="field-label">{{ $t('email.settings.subject') }}</span>
      <input :value="store.subjectTemplate" type="text" spellcheck="false" @input="onSubject" />
    </label>
    <label class="field">
      <span class="field-label">{{ $t('email.settings.notePrefilledIntoTheMessage') }}</span>
      <textarea :value="store.noteTemplate" rows="2" @input="onNote"></textarea>
    </label>

    <h4>{{ $t('email.settings.afterCreatingTheFile') }}</h4>
    <SettingToggle :is-checked="store.shouldRevealAfterCreate" @change="store.setRevealAfterCreate">
      {{ $t('email.settings.alsoShowTheSealedFile') }}
    </SettingToggle>

    <p class="hint">
      <AppIcon name="mail" />
      <span>
        <i18n-t keypath="email.settings.templateHint" tag="span">
          <template #name><code>{name}</code></template>
          <template #expires><code>{expires}</code></template>
        </i18n-t>
      </span>
    </p>

    <div class="actions">
      <button type="button" class="btn btn-sm" @click="store.resetTemplates()">
        {{ $t('email.settings.resetToDefaults') }}
      </button>
    </div>
  </section>
</template>

<style scoped src="./Styles/EmailSettings.css"></style>
