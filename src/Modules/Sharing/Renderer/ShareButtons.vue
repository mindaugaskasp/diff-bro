<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { PickerModel } from './PickerModel'

withDefaults(
  defineProps<{
    picker: PickerModel
    isNetwork?: boolean
    isSnippet?: boolean
    isSending?: boolean
  }>(),
  { isNetwork: false, isSnippet: false, isSending: false }
)
defineEmits<{ send: []; email: []; file: []; address: []; close: [] }>()
</script>

<template>
  <div class="dialog-actions">
    <button type="button" class="btn btn-ghost" @click="$emit('close')">
      {{ $t('common.cancel') }}
    </button>
    <template v-if="isNetwork">
      <template v-if="!isSnippet">
        <button
          type="button"
          class="btn btn-sm"
          :disabled="!picker.hasEveryEmail.value || isSending"
          @click="$emit('email')"
        >
          {{ $t('lan.share.email') }}
        </button>
        <button
          type="button"
          class="btn btn-sm"
          :disabled="!picker.canSubmit.value || isSending"
          @click="$emit('file')"
        >
          {{ $t('share.diffDialog.createFile') }}
        </button>
      </template>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="!picker.canSubmit.value || isSending"
        @click="$emit('send')"
      >
        <AppIcon name="send" />
        {{ isSending ? $t('lan.share.sending') : $t('lan.share.sendNow') }}
      </button>
    </template>
    <template v-else>
      <button
        v-if="picker.canSubmit.value && !picker.hasEveryEmail.value"
        type="button"
        class="btn btn-sm"
        @click="$emit('address')"
      >
        {{ $t('share.diffDialog.addAnAddress') }}
      </button>
      <!-- The primary is what the user can actually do now: a disabled primary
           that never explains itself is how a toolbar comes to look switched off. -->
      <button
        type="button"
        class="btn"
        :class="picker.hasEveryEmail.value ? 'btn-sm' : 'btn-primary'"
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
