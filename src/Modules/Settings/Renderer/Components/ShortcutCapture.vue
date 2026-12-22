<script setup lang="ts">
import { computed, watch } from 'vue'
import { acceleratorLabel } from '../../../../Shared/Kernel/acceleratorLabel'
import type { SettingsStore } from '../SettingsStore'
import type { ShortcutDesk } from '../ShortcutDesk'
import { useShortcutCapture } from '../useShortcutCapture'

const props = defineProps<{ store: SettingsStore; desk: ShortcutDesk }>()
const { isCapturing, verdict, start, stop, apply, onKeydown } = useShortcutCapture(
  props.store,
  props.desk
)
const emit = defineEmits<{ capturing: [isOn: boolean] }>()
watch(isCapturing, (isOn) => {
  emit('capturing', isOn)
})
const label = computed(() => acceleratorLabel(props.store.quickLookShortcut, props.desk.isMac))
const isDefault = computed(() => props.store.quickLookShortcut === props.desk.defaultShortcut)
</script>

<template>
  <span id="shortcut-capture-label" class="capture-label">{{ $t('shortcutCapture.label') }}</span>
  <div class="shortcut-capture">
    <button
      type="button"
      class="capture-field"
      aria-labelledby="shortcut-capture-label shortcut-capture-value"
      :class="{ capturing: isCapturing }"
      @click="start"
      @keydown="onKeydown"
      @blur="stop"
    >
      <span v-if="isCapturing" id="shortcut-capture-value" class="capture-value prompt">
        {{ $t('shortcutCapture.pressAKeyCombination') }}
        <span class="esc">{{ $t('shortcutCapture.escToCancel') }}</span>
      </span>
      <kbd v-else id="shortcut-capture-value" class="capture-value">{{ label }}</kbd>
    </button>
    <button v-if="!isDefault" type="button" class="btn btn-sm" @click="apply(desk.defaultShortcut)">
      {{ $t('shortcutCapture.reset') }}
    </button>
  </div>
  <p class="setting-note capture-note" :class="verdict?.type">
    {{ $t(verdict ? verdict.textKey : 'shortcutCapture.how') }}
  </p>
</template>

<style scoped src="../Styles/ShortcutCapture.css"></style>
