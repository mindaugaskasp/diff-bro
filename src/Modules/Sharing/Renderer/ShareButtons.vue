<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { PickerModel } from './PickerModel'

const props = withDefaults(
  defineProps<{
    picker: PickerModel
    isNetwork?: boolean
    isSnippet?: boolean
    isSending?: boolean
    // Everyone picked is online: Send now can reach them all.
    isEveryoneReachable?: boolean
  }>(),
  { isNetwork: false, isSnippet: false, isSending: false, isEveryoneReachable: true }
)
const emit = defineEmits<{ send: []; email: []; file: []; address: []; close: [] }>()

// While someone picked is offline, a diff goes as a file; a snippet has no other way.
const isFileFirst = computed(() => !props.isSnippet && !props.isEveryoneReachable)

// A way out that cannot go says why when pressed, until it can.
const asked = ref<'email' | 'send' | null>(null)
const reasonKey = computed(() => {
  if (asked.value === 'email' && !props.picker.hasEveryEmail.value)
    return 'share.diffDialog.noAddress'
  if (asked.value === 'send' && !props.isEveryoneReachable) return 'share.diffDialog.offline'
  return null
})

function askEmail(): void {
  asked.value = 'email'
  if (props.picker.hasEveryEmail.value) emit('email')
}

function askSend(): void {
  asked.value = 'send'
  if (props.isEveryoneReachable) emit('send')
}
</script>

<template>
  <p class="share-reason" role="alert">{{ reasonKey ? $t(reasonKey) : '' }}</p>
  <div class="dialog-actions">
    <button type="button" class="btn btn-ghost" @click="$emit('close')">
      {{ $t('common.cancel') }}
    </button>
    <template v-if="isNetwork">
      <template v-if="!isSnippet">
        <button
          type="button"
          class="btn"
          :disabled="!picker.canSubmit.value || isSending"
          @click="askEmail"
        >
          {{ $t('lan.share.email') }}
        </button>
        <button
          v-if="!isFileFirst"
          type="button"
          class="btn"
          :disabled="!picker.canSubmit.value || isSending"
          @click="$emit('file')"
        >
          {{ $t('share.diffDialog.createFile') }}
        </button>
      </template>
      <button
        type="button"
        class="btn"
        :class="{ 'btn-primary': !isFileFirst }"
        :disabled="!picker.canSubmit.value || isSending"
        @click="askSend"
      >
        <AppIcon name="send" />
        {{ isSending ? $t('lan.share.sending') : $t('lan.share.sendNow') }}
      </button>
      <button
        v-if="isFileFirst"
        type="button"
        class="btn btn-primary"
        :disabled="!picker.canSubmit.value || isSending"
        @click="$emit('file')"
      >
        {{ $t('share.diffDialog.createFile') }}
      </button>
    </template>
    <template v-else>
      <button
        v-if="picker.canSubmit.value && !picker.hasEveryEmail.value"
        type="button"
        class="btn"
        @click="$emit('address')"
      >
        {{ $t('share.diffDialog.addAnAddress') }}
      </button>
      <!-- The primary is what the user can actually do now: a disabled primary
           that never explains itself is how a toolbar comes to look switched off. -->
      <button
        type="button"
        class="btn"
        :class="{ 'btn-primary': !picker.hasEveryEmail.value }"
        :disabled="!picker.canSubmit.value"
        @click="$emit('file')"
      >
        {{ $t('share.diffDialog.createFile') }}
      </button>
      <button
        v-if="picker.hasEveryEmail.value"
        type="button"
        class="btn btn-primary"
        @click="$emit('email')"
      >
        <AppIcon name="mail" />
        {{ $t('share.diffDialog.emailThisDiff') }}
      </button>
    </template>
  </div>
</template>

<style scoped src="./Styles/ShareButtons.css"></style>
