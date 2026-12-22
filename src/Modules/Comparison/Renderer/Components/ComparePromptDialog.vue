<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import type { OpenChoice } from '../Opening/createOpenPromptStore'
import type { OpenPrompt } from '../Opening/OpenPrompt'

// Asks whether a file opened beside another still open is compared with
// it or takes a tab of its own.
defineProps<{ prompt: OpenPrompt }>()
defineEmits<{ choose: [choice: OpenChoice] }>()
</script>

<template>
  <DialogShell
    size="medium"
    should-close-on-backdrop
    :title="$t('openWith.prompt.title', { name: prompt.previous })"
    @close="$emit('choose', 'tab')"
  >
    <i18n-t keypath="openWith.prompt.body" tag="p" class="dialog-note">
      <template #next>
        <strong>{{ prompt.next }}</strong>
      </template>
      <template #previous>
        <strong>{{ prompt.previous }}</strong>
      </template>
    </i18n-t>
    <div class="owp-sides">
      <span class="owp-side">
        <span class="owp-label">{{ $t('openWith.prompt.left') }}</span>
        <span class="owp-name">{{ prompt.previous }}</span>
      </span>
      <AppIcon name="arrow-right" class="owp-arrow" />
      <span class="owp-side">
        <span class="owp-label">{{ $t('openWith.prompt.right') }}</span>
        <span class="owp-name">{{ prompt.next }}</span>
      </span>
    </div>
    <template #actions>
      <button class="btn" @click="$emit('choose', 'tab')">
        {{ $t('openWith.prompt.newTab') }}
      </button>
      <button class="btn btn-primary" @click="$emit('choose', 'compare')">
        {{ $t('openWith.prompt.compare') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="../Styles/ComparePromptDialog.css"></style>
