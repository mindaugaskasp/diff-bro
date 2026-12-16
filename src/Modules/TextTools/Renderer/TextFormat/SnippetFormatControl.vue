<script setup lang="ts">
import { computed } from 'vue'
import ActionMenu from '../../../../Shared/Ui/Menu/ActionMenu.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { FORMAT_TYPES } from '../../Domain/TextFormat/formatTypes'

withDefaults(defineProps<{ isDisabled?: boolean }>(), { isDisabled: false })
const type = defineModel<string>('type', { required: true })
const emit = defineEmits<{ format: [] }>()

const shown = computed(() => FORMAT_TYPES.filter((entry) => entry.id === type.value))
const choices = computed(() =>
  FORMAT_TYPES.map((entry) => ({ action: entry.id, label: t(entry.labelKey), icon: entry.icon }))
)
function formatAs(picked: string): void {
  type.value = picked
  emit('format')
}
</script>

<template>
  <span class="fmt-split">
    <button
      v-for="entry in shown"
      :key="entry.id"
      type="button"
      class="btn btn-sm fmt-main"
      :disabled="isDisabled"
      @click="emit('format')"
    >
      {{ $t('snippetFormat.formatAs', { type: $t(entry.labelKey) }) }}
    </button>
    <ActionMenu
      icon="chevron-down"
      :label="$t('snippetFormat.otherType')"
      :items="choices"
      trigger-class="btn btn-sm btn-square fmt-more"
      :is-disabled="isDisabled"
      @pick="formatAs"
    />
  </span>
</template>

<style scoped src="./Styles/SnippetFormatControl.css"></style>
