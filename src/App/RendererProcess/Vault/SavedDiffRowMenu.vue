<script setup lang="ts">
import RowMenu from '../../../Shared/Ui/Menu/RowMenu.vue'
import { useSavedDiffRowMenu } from './useSavedDiffRowMenu'

const props = defineProps<{
  anchor: { readonly id: string; readonly x: number; readonly y: number }
}>()
const emit = defineEmits<{ close: [] }>()

const { entries, pick } = useSavedDiffRowMenu(() => props.anchor.id)
</script>

<template>
  <RowMenu
    :label="$t('rowMenu.label')"
    :anchor="anchor"
    :entries="entries"
    @pick="pick"
    @close="emit('close')"
  />
</template>
