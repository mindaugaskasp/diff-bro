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
  <div class="shortcut-capture">
    <button
      type="button"
      class="capture-field"
      :class="{ capturing: isCapturing }"
      @click="start"
      @keydown="onKeydown"
      @blur="stop"
    >
      <span v-if="isCapturing" class="prompt">
        {{ $t('shortcutCapture.pressAKeyCombination') }}
        <span class="esc">{{ $t('shortcutCapture.escToCancel') }}</span>
      </span>
      <kbd v-else>{{ label }}</kbd>
    </button>
    <button v-if="!isDefault" type="button" class="btn btn-sm" @click="apply(desk.defaultShortcut)">
      {{ $t('shortcutCapture.reset') }}
    </button>
  </div>
  <p v-if="verdict" class="capture-msg" :class="verdict.type">{{ $t(verdict.textKey) }}</p>
</template>

<style scoped src="../Styles/ShortcutCapture.css"></style>
