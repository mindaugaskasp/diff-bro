<script setup lang="ts">
import { computed } from 'vue'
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
defineEmits<{ send: []; email: []; file: []; address: []; close: [] }>()

// While someone picked is offline, a diff goes as a file; a snippet has no other way.
const isFileFirst = computed(() => !props.isSnippet && !props.isEveryoneReachable)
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
          v-if="!isFileFirst"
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
        class="btn"
        :class="isFileFirst ? 'btn-sm' : 'btn-primary'"
        :disabled="!picker.canSubmit.value || isSending || !isEveryoneReachable"
        @click="$emit('send')"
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
